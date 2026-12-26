using BloggerSync.Application.Common;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using BloggerSync.Application.Sync;
using BloggerSync.Domain;
using BloggerSync.Domain.Enums;
using BloggerSync.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Infrastructure.Services;

public class HierarchyService(AppDbContext db) : IHierarchyService
{
    private record StatusCount(int TopicId, ContentStatus Status, int Count);

    public async Task<IReadOnlyList<CategoryNodeDto>> GetTreeAsync(bool includeItems, bool includeInactive, CancellationToken ct)
    {
        var cats = await db.Categories.AsNoTracking().Where(c => includeInactive || c.IsActive).ToListAsync(ct);
        var subs = await db.SubCategories.AsNoTracking().Where(s => includeInactive || s.IsActive).ToListAsync(ct);
        var topics = await db.Topics.AsNoTracking().Where(t => includeInactive || t.IsActive).ToListAsync(ct);

        var pageCounts = await db.Pages.AsNoTracking().GroupBy(p => new { p.TopicId, p.Status })
            .Select(g => new StatusCount(g.Key.TopicId, g.Key.Status, g.Count())).ToListAsync(ct);
        var postCounts = await db.Posts.AsNoTracking().GroupBy(p => new { p.TopicId, p.Status })
            .Select(g => new StatusCount(g.Key.TopicId, g.Key.Status, g.Count())).ToListAsync(ct);

        ILookup<int, TreeItemDto>? items = null;
        if (includeItems)
        {
            var pageItems = await db.Pages.AsNoTracking()
                .Select(p => new { p.TopicId, p.Id, p.Title, p.Status, p.DisplayOrder, p.BloggerPageId, p.LastSyncedAt, p.UpdatedAt, p.SyncError })
                .ToListAsync(ct);
            var postItems = await db.Posts.AsNoTracking()
                .Select(p => new { p.TopicId, p.Id, p.Title, p.Status, p.PublishedAt, p.BloggerPostId, p.LastSyncedAt, p.UpdatedAt, p.SyncError })
                .ToListAsync(ct);
            items = pageItems
                .OrderBy(p => p.DisplayOrder).ThenBy(p => p.Title)
                .Select(p => (p.TopicId, Item: new TreeItemDto(p.Id, "page", p.Title, p.Status,
                    SyncStateCalculator.Calculate(p.BloggerPageId, p.Status, p.LastSyncedAt, p.UpdatedAt, p.SyncError), p.DisplayOrder)))
                .Concat(postItems
                    .OrderByDescending(p => p.PublishedAt ?? p.UpdatedAt)
                    .Select(p => (p.TopicId, Item: new TreeItemDto(p.Id, "post", p.Title, p.Status,
                        SyncStateCalculator.Calculate(p.BloggerPostId, p.Status, p.LastSyncedAt, p.UpdatedAt, p.SyncError), 0))))
                .ToLookup(x => x.TopicId, x => x.Item);
        }

        NodeCounts CountsFor(IEnumerable<int> topicIds)
        {
            var set = topicIds.ToHashSet();
            var pc = pageCounts.Where(c => set.Contains(c.TopicId)).ToList();
            var po = postCounts.Where(c => set.Contains(c.TopicId)).ToList();
            var all = pc.Concat(po).ToList();
            return new NodeCounts(pc.Sum(c => c.Count), po.Sum(c => c.Count),
                all.Where(c => c.Status == ContentStatus.Draft).Sum(c => c.Count),
                all.Where(c => c.Status == ContentStatus.Submitted).Sum(c => c.Count),
                all.Where(c => c.Status == ContentStatus.Published).Sum(c => c.Count));
        }

        return cats
            .OrderBy(c => c.DisplayOrder).ThenBy(c => c.Name)
            .Select(c =>
            {
                var subNodes = subs.Where(s => s.CategoryId == c.Id)
                    .OrderBy(s => s.DisplayOrder).ThenBy(s => s.Name)
                    .Select(s =>
                    {
                        var topicNodes = topics.Where(t => t.SubCategoryId == s.Id)
                            .OrderBy(t => t.DisplayOrder).ThenBy(t => t.Name)
                            .Select(t => new TopicNodeDto(t.Id, t.Name, t.Slug, t.IsActive, t.DisplayOrder,
                                CountsFor([t.Id]), items?[t.Id].ToList()))
                            .ToList();
                        return new SubCategoryNodeDto(s.Id, s.Name, s.Slug, s.IsActive, s.DisplayOrder,
                            CountsFor(topicNodes.Select(t => t.Id)), topicNodes);
                    })
                    .ToList();
                return new CategoryNodeDto(c.Id, c.Name, c.Slug, c.IsActive, c.DisplayOrder,
                    CountsFor(subNodes.SelectMany(s => s.Topics).Select(t => t.Id)), subNodes);
            })
            .ToList();
    }

    public async Task<MoveResultDto> MoveNodeAsync(MoveNodeDto dto, CancellationToken ct)
    {
        switch (dto.Kind.Trim().ToLowerInvariant())
        {
            case "subcategory":
            {
                if (dto.Id == KnownIds.UncategorizedSubCategoryId) throw new ConflictException("The Uncategorized sub-category cannot be moved.");
                var sub = await db.SubCategories.FindAsync([dto.Id], ct) ?? throw new NotFoundException("SubCategory", dto.Id);
                if (!await db.Categories.AnyAsync(c => c.Id == dto.NewParentId, ct)) throw new NotFoundException("Category", dto.NewParentId);
                var parentChanged = sub.CategoryId != dto.NewParentId;
                if (parentChanged)
                {
                    sub.Slug = await SlugHelper.MakeUniqueAsync(sub.Slug,
                        s => db.SubCategories.AnyAsync(x => x.CategoryId == dto.NewParentId && x.Slug == s && x.Id != sub.Id, ct));
                    sub.CategoryId = dto.NewParentId;
                }
                await PlaceAsync(db.SubCategories.Where(s => s.CategoryId == dto.NewParentId && s.Id != sub.Id)
                    .OrderBy(s => s.DisplayOrder).ToListAsync(ct), sub, dto.DisplayOrder,
                    (s, o) => s.DisplayOrder = o);
                await db.SaveChangesAsync(ct);
                var resync = parentChanged
                    ? await db.MarkPendingAsync(db.Topics.Where(t => t.SubCategoryId == sub.Id).Select(t => t.Id), ct) : 0;
                return new MoveResultDto(1, resync);
            }
            case "topic":
            {
                if (dto.Id == KnownIds.UncategorizedTopicId) throw new ConflictException("The Uncategorized topic cannot be moved.");
                var topic = await db.Topics.FindAsync([dto.Id], ct) ?? throw new NotFoundException("Topic", dto.Id);
                if (!await db.SubCategories.AnyAsync(s => s.Id == dto.NewParentId, ct)) throw new NotFoundException("SubCategory", dto.NewParentId);
                var parentChanged = topic.SubCategoryId != dto.NewParentId;
                if (parentChanged)
                {
                    topic.Slug = await SlugHelper.MakeUniqueAsync(topic.Slug,
                        s => db.Topics.AnyAsync(x => x.SubCategoryId == dto.NewParentId && x.Slug == s && x.Id != topic.Id, ct));
                    topic.SubCategoryId = dto.NewParentId;
                }
                await PlaceAsync(db.Topics.Where(t => t.SubCategoryId == dto.NewParentId && t.Id != topic.Id)
                    .OrderBy(t => t.DisplayOrder).ToListAsync(ct), topic, dto.DisplayOrder,
                    (t, o) => t.DisplayOrder = o);
                await db.SaveChangesAsync(ct);
                var resync = parentChanged
                    ? await db.MarkPendingAsync(db.Topics.Where(t => t.Id == topic.Id).Select(t => t.Id), ct) : 0;
                return new MoveResultDto(1, resync);
            }
            default:
                throw new BadRequestException("Kind must be 'subcategory' or 'topic'.");
        }
    }

    /// <summary>Inserts <paramref name="moved"/> at 1-based <paramref name="position"/> (default: last) and renumbers.</summary>
    private static async Task PlaceAsync<T>(Task<List<T>> siblingsTask, T moved, int? position, Action<T, int> setOrder)
    {
        var siblings = await siblingsTask;
        var index = Math.Clamp((position ?? siblings.Count + 1) - 1, 0, siblings.Count);
        siblings.Insert(index, moved);
        for (var i = 0; i < siblings.Count; i++) setOrder(siblings[i], i + 1);
    }
}
