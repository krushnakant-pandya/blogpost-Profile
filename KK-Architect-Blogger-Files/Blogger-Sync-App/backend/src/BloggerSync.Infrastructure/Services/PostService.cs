using BloggerSync.Application.Common;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using BloggerSync.Application.Sync;
using BloggerSync.Application.Workflow;
using BloggerSync.Domain.Entities;
using BloggerSync.Domain.Enums;
using BloggerSync.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Infrastructure.Services;

public class PostService(AppDbContext db, IBloggerSyncService sync) : IPostService
{
    private IQueryable<Post> WithPath() => db.Posts.Include(p => p.Topic).ThenInclude(t => t.SubCategory).ThenInclude(s => s.Category);

    public async Task<PagedResult<PostListItemDto>> ListAsync(PostQuery q, CancellationToken ct)
    {
        var query = WithPath().AsNoTracking();
        if (q.Status is not null) query = query.Where(p => p.Status == q.Status);
        if (q.TopicId is not null) query = query.Where(p => p.TopicId == q.TopicId);
        if (q.SubCategoryId is not null) query = query.Where(p => p.Topic.SubCategoryId == q.SubCategoryId);
        if (q.CategoryId is not null) query = query.Where(p => p.Topic.SubCategory.CategoryId == q.CategoryId);
        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var s = q.Search.Trim();
            query = query.Where(p => p.Title.Contains(s) || (p.Excerpt != null && p.Excerpt.Contains(s)) || p.ContentHtml.Contains(s));
        }
        if (!string.IsNullOrWhiteSpace(q.Tag))
        {
            // Tags are comma-separated: match whole entries only.
            var t = q.Tag.Trim();
            query = query.Where(p => p.Tags != null &&
                ("," + p.Tags.Replace(", ", ",") + ",").Contains("," + t + ","));
        }

        var total = await query.CountAsync(ct);
        var pageSize = Math.Clamp(q.PageSize, 1, 100);
        var page = Math.Max(1, q.Page);
        var items = await query
            .OrderByDescending(p => p.PublishedAt ?? p.UpdatedAt).ThenByDescending(p => p.Id)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .ToListAsync(ct);
        return new PagedResult<PostListItemDto>(items.Select(ToListItem).ToList(), page, pageSize, total);
    }

    public async Task<IReadOnlyList<string>> GetTagsAsync(CancellationToken ct)
    {
        var raw = await db.Posts.AsNoTracking().Where(p => p.Tags != null).Select(p => p.Tags!).ToListAsync(ct);
        return TextHelper.NormalizeTags(raw).OrderBy(t => t, StringComparer.OrdinalIgnoreCase).ToList();
    }

    public async Task<PostDto> GetAsync(int id, CancellationToken ct)
    {
        var post = await WithPath().AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct)
                   ?? throw new NotFoundException("Post", id);
        return ToDto(post);
    }

    public async Task<PostDto> CreateAsync(PostUpsertDto dto, CancellationToken ct)
    {
        await EnsureTopicAsync(dto.TopicId, ct);
        var post = new Post { Status = ContentStatus.Draft };
        await ApplyAsync(post, dto, ct);
        db.Posts.Add(post);
        await db.SaveChangesAsync(ct);
        return await GetAsync(post.Id, ct);
    }

    public async Task<PostDto> UpdateAsync(int id, PostUpsertDto dto, CancellationToken ct)
    {
        var post = await db.Posts.FindAsync([id], ct) ?? throw new NotFoundException("Post", id);
        await EnsureTopicAsync(dto.TopicId, ct);
        await ApplyAsync(post, dto, ct);
        await db.SaveChangesAsync(ct);
        if (post.Status == ContentStatus.Published) await sync.PushPostAsync(id, ct);
        return await GetAsync(id, ct);
    }

    public async Task DeleteAsync(int id, bool deleteOnBlogger, CancellationToken ct)
    {
        var post = await db.Posts.FindAsync([id], ct) ?? throw new NotFoundException("Post", id);
        if (deleteOnBlogger && post.BloggerPostId is not null) await sync.DeleteRemotePostAsync(post.BloggerPostId, ct);
        db.Posts.Remove(post);
        await db.SaveChangesAsync(ct);
    }

    public async Task<PostDto> TransitionAsync(int id, WorkflowAction action, PostUpsertDto? dto, CancellationToken ct)
    {
        var post = await db.Posts.FindAsync([id], ct) ?? throw new NotFoundException("Post", id);
        var next = WorkflowRules.Apply(post.Status, action);
        if (dto is not null)
        {
            await EnsureTopicAsync(dto.TopicId, ct);
            await ApplyAsync(post, dto, ct);
        }
        post.Status = next;
        if (action == WorkflowAction.Publish) post.PublishedAt ??= DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        switch (action)
        {
            case WorkflowAction.Publish or WorkflowAction.Update:
                await sync.PushPostAsync(id, ct);
                break;
            case WorkflowAction.RevertToDraft:
                await sync.RevertPostAsync(id, ct);
                break;
        }
        return await GetAsync(id, ct);
    }

    public async Task<PostDto> SyncAsync(int id, CancellationToken ct)
    {
        if (!await db.Posts.AnyAsync(p => p.Id == id, ct)) throw new NotFoundException("Post", id);
        await sync.PushPostAsync(id, ct);
        return await GetAsync(id, ct);
    }

    public async Task<MoveResultDto> MoveAsync(MoveContentDto dto, CancellationToken ct)
    {
        await EnsureTopicAsync(dto.TopicId, ct);
        var posts = await db.Posts.Where(p => dto.Ids.Contains(p.Id)).ToListAsync(ct);
        var moved = posts.Where(p => p.TopicId != dto.TopicId).ToList();
        foreach (var p in moved) p.TopicId = dto.TopicId;
        await db.SaveChangesAsync(ct);
        return new MoveResultDto(moved.Count, moved.Count(p => p.BloggerPostId != null));
    }

    private async Task ApplyAsync(Post post, PostUpsertDto dto, CancellationToken ct)
    {
        post.TopicId = dto.TopicId;
        post.Title = dto.Title.Trim();
        post.ContentHtml = HierarchyMarker.Strip(dto.ContentHtml);
        post.Excerpt = string.IsNullOrWhiteSpace(dto.Excerpt) ? null : dto.Excerpt.Trim();
        var tags = TextHelper.NormalizeTags(dto.Tags);
        post.Tags = tags.Count == 0 ? null : string.Join(",", tags);

        var wanted = string.IsNullOrWhiteSpace(dto.Slug) ? (post.Id == 0 ? dto.Title : post.Slug) : dto.Slug;
        post.Slug = await SlugHelper.MakeUniqueAsync(SlugHelper.Slugify(wanted),
            s => db.Posts.AnyAsync(p => p.Slug == s && p.Id != post.Id, ct));
    }

    private async Task EnsureTopicAsync(int topicId, CancellationToken ct)
    {
        if (!await db.Topics.AnyAsync(t => t.Id == topicId, ct)) throw new NotFoundException("Topic", topicId);
    }

    private static TopicPath PathOf(Post p) => new(p.TopicId,
        p.Topic.SubCategory.Category.Name, p.Topic.SubCategory.Category.Slug,
        p.Topic.SubCategory.Name, p.Topic.SubCategory.Slug, p.Topic.Name, p.Topic.Slug);

    private static PostListItemDto ToListItem(Post p) =>
        new(p.Id, p.Title, p.Slug, p.Excerpt, p.TagList, p.Topic.ToPathDto(), p.Status,
            SyncStateCalculator.Calculate(p), p.PublishedAt, p.BloggerUrl, p.LastSyncedAt, p.SyncError, p.UpdatedAt, p.BloggerPostId);

    private static PostDto ToDto(Post p) =>
        new(p.Id, p.TopicId, p.Title, p.Slug, p.ContentHtml, p.Excerpt, p.TagList, p.Status,
            SyncStateCalculator.Calculate(p), p.PublishedAt, p.BloggerPostId, p.BloggerUrl, p.LastSyncedAt,
            p.SyncError, p.CreatedAt, p.UpdatedAt, p.Topic.ToPathDto(),
            LabelMapper.BuildLabels(PathOf(p), p.TagList),
            WorkflowRules.AllowedActions(p.Status).Select(WorkflowRules.ToApiName).ToList());
}
