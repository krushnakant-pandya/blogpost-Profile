using BloggerSync.Application.Common;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using BloggerSync.Application.Sync;
using BloggerSync.Domain;
using BloggerSync.Domain.Enums;
using BloggerSync.Infrastructure.Blogger;
using BloggerSync.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Infrastructure.Services;

/// <summary>All dashboard figures in one call, computed from the local database and the sync log.</summary>
public class DashboardService(AppDbContext db, IBloggerAuthService auth, IBloggerGateway gateway) : IDashboardService
{
    private record Row(int Id, string Kind, string Title, int TopicId, ContentStatus Status, DateTime UpdatedAt,
        DateTime? PublishedAt, string? BloggerId, DateTime? LastSyncedAt, string? SyncError, string? Tags)
    {
        public SyncState State => SyncStateCalculator.Calculate(BloggerId, Status, LastSyncedAt, UpdatedAt, SyncError);
    }

    public async Task<DashboardDto> GetAsync(CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var posts = await db.Posts.AsNoTracking()
            .Select(p => new Row(p.Id, "post", p.Title, p.TopicId, p.Status, p.UpdatedAt, p.PublishedAt, p.BloggerPostId,
                p.LastSyncedAt, p.SyncError, p.Tags)).ToListAsync(ct);
        var pages = await db.Pages.AsNoTracking()
            .Select(p => new Row(p.Id, "page", p.Title, p.TopicId, p.Status, p.UpdatedAt, null, p.BloggerPageId,
                p.LastSyncedAt, p.SyncError, null)).ToListAsync(ct);
        var all = posts.Concat(pages).ToList();

        var paths = (await db.GetTopicPathsAsync(ct)).ToDictionary(t => t.TopicId);
        var topicToCategory = await db.Topics.AsNoTracking()
            .Select(t => new { t.Id, t.SubCategory.CategoryId }).ToDictionaryAsync(x => x.Id, x => x.CategoryId, ct);
        string PathOf(int topicId) => paths.TryGetValue(topicId, out var p) ? p.Display : "?";
        ItemRefDto Ref(Row r) => new(r.Id, r.Kind, r.Title, PathOf(r.TopicId), r.Status, r.UpdatedAt, r.SyncError);

        var publishedPosts = posts.Where(p => p.Status == ContentStatus.Published && p.PublishedAt is not null).ToList();
        var kpis = new KpiDto(
            pages.Count, posts.Count,
            all.Count(r => r.Status == ContentStatus.Published),
            all.Count(r => r.Status == ContentStatus.Submitted),
            all.Count(r => r.Status == ContentStatus.Draft),
            all.Count(r => r.State == SyncState.Synced),
            all.Count(r => r.State == SyncState.Pending),
            all.Count(r => r.State == SyncState.Error),
            publishedPosts.Count(p => p.PublishedAt > now.AddDays(-30)),
            publishedPosts.Count(p => p.PublishedAt <= now.AddDays(-30) && p.PublishedAt > now.AddDays(-60)));

        // Last 12 months, oldest first, including empty months.
        var firstMonth = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-11);
        var perMonth = Enumerable.Range(0, 12).Select(i => firstMonth.AddMonths(i))
            .Select(m => new MonthCountDto(m.ToString("yyyy-MM"),
                publishedPosts.Count(p => p.PublishedAt!.Value.Year == m.Year && p.PublishedAt.Value.Month == m.Month)))
            .ToList();

        var categories = await db.Categories.AsNoTracking().OrderBy(c => c.DisplayOrder).ThenBy(c => c.Name)
            .Select(c => new { c.Id, c.Name }).ToListAsync(ct);
        var byCategory = categories.Select(c =>
            {
                var rows = all.Where(r => topicToCategory.TryGetValue(r.TopicId, out var cid) && cid == c.Id).ToList();
                return new CategoryStatusDto(c.Id, c.Name,
                    rows.Count(r => r.Status == ContentStatus.Draft),
                    rows.Count(r => r.Status == ContentStatus.Submitted),
                    rows.Count(r => r.Status == ContentStatus.Published));
            })
            .Where(c => c.Draft + c.Submitted + c.Published > 0 || c.CategoryId != KnownIds.UncategorizedCategoryId)
            .ToList();

        var since = now.Date.AddDays(-29);
        var logs = await db.SyncLogs.AsNoTracking().Where(l => l.StartedAt >= since && l.EntityType != "Batch")
            .Select(l => new { l.StartedAt, l.Direction, l.Result }).ToListAsync(ct);
        var activity = Enumerable.Range(0, 30).Select(i => since.AddDays(i)).Select(d =>
        {
            var day = logs.Where(l => l.StartedAt.Date == d).ToList();
            return new DailySyncDto(d.ToString("yyyy-MM-dd"),
                day.Count(l => l.Direction is SyncDirection.Push or SyncDirection.Revert && l.Result == SyncResult.Success),
                day.Count(l => l.Direction == SyncDirection.Pull && l.Result == SyncResult.Success),
                day.Count(l => l.Result is SyncResult.Failed or SyncResult.Conflict));
        }).ToList();

        var topTags = posts.SelectMany(p => TextHelper.NormalizeTags(p.Tags is null ? [] : [p.Tags]))
            .GroupBy(t => t, StringComparer.OrdinalIgnoreCase)
            .Select(g => new TagCountDto(g.Key, g.Count()))
            .OrderByDescending(t => t.Count).ThenBy(t => t.Tag).Take(10).ToList();

        var withPublished = all.Where(r => r.Status == ContentStatus.Published).Select(r => r.TopicId).ToHashSet();
        var gaps = await db.Topics.AsNoTracking()
            .Where(t => t.IsActive && t.Id != KnownIds.UncategorizedTopicId && t.SubCategory.IsActive && t.SubCategory.Category.IsActive)
            .OrderBy(t => t.SubCategory.Category.DisplayOrder).ThenBy(t => t.SubCategory.DisplayOrder).ThenBy(t => t.DisplayOrder)
            .Select(t => t.Id).ToListAsync(ct);
        var contentGaps = gaps.Where(id => !withPublished.Contains(id)).Select(id => new ContentGapDto(id, PathOf(id))).ToList();

        PageViewsDto? views = null;
        if (await auth.IsConnectedAsync(ct))
        {
            try
            {
                var blog = await gateway.GetBlogAsync(ct);
                if (blog.PageViewsAllTime is not null || blog.PageViews30Days is not null)
                    views = new PageViewsDto(blog.PageViewsAllTime, blog.PageViews30Days);
            }
            catch (Exception e) when (e is Google.GoogleApiException or HttpRequestException
                                          or Google.Apis.Auth.OAuth2.Responses.TokenResponseException
                                          or BloggerNotConnectedException) { /* tile stays hidden */ }
        }

        return new DashboardDto(kpis, perMonth, byCategory, activity, topTags,
            all.Where(r => r.Status == ContentStatus.Submitted).OrderBy(r => r.UpdatedAt).Take(8).Select(Ref).ToList(),
            all.Where(r => r.State == SyncState.Error).OrderByDescending(r => r.UpdatedAt).Take(8).Select(Ref).ToList(),
            all.OrderByDescending(r => r.UpdatedAt).Take(8).Select(Ref).ToList(),
            all.Where(r => r.TopicId == KnownIds.UncategorizedTopicId).OrderByDescending(r => r.UpdatedAt).Take(8).Select(Ref).ToList(),
            contentGaps.Take(12).ToList(),
            views);
    }
}
