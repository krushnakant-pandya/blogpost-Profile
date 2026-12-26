using BloggerSync.Application.Dtos;
using BloggerSync.Application.Sync;
using BloggerSync.Domain.Entities;
using BloggerSync.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Infrastructure.Services;

/// <summary>Helpers shared by the services for hierarchy paths.</summary>
public static class PathQueries
{
    public static async Task<List<TopicPath>> GetTopicPathsAsync(this AppDbContext db, CancellationToken ct) =>
        await db.Topics.AsNoTracking()
            .Select(t => new TopicPath(t.Id,
                t.SubCategory.Category.Name, t.SubCategory.Category.Slug,
                t.SubCategory.Name, t.SubCategory.Slug,
                t.Name, t.Slug))
            .ToListAsync(ct);

    public static async Task<TopicPath?> GetTopicPathAsync(this AppDbContext db, int topicId, CancellationToken ct) =>
        await db.Topics.AsNoTracking().Where(t => t.Id == topicId)
            .Select(t => new TopicPath(t.Id,
                t.SubCategory.Category.Name, t.SubCategory.Category.Slug,
                t.SubCategory.Name, t.SubCategory.Slug,
                t.Name, t.Slug))
            .FirstOrDefaultAsync(ct);

    public static HierarchyPathDto ToPathDto(this Topic t) =>
        new(t.SubCategory.CategoryId, t.SubCategory.Category.Name, t.SubCategoryId, t.SubCategory.Name, t.Id, t.Name);

    /// <summary>Marks synced Pages/Posts under the given topics as Pending (bumps UpdatedAt). Returns the count.</summary>
    public static async Task<int> MarkPendingAsync(this AppDbContext db, IQueryable<int> topicIds, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var posts = await db.Posts.Where(p => p.BloggerPostId != null && topicIds.Contains(p.TopicId))
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.UpdatedAt, now), ct);
        var pages = await db.Pages.Where(p => p.BloggerPageId != null && topicIds.Contains(p.TopicId))
            .ExecuteUpdateAsync(s => s.SetProperty(p => p.UpdatedAt, now), ct);
        return posts + pages;
    }
}
