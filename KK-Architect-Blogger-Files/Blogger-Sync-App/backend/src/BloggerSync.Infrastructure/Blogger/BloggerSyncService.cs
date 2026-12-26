using BloggerSync.Application.Common;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using BloggerSync.Application.Sync;
using BloggerSync.Domain;
using BloggerSync.Domain.Entities;
using BloggerSync.Domain.Enums;
using BloggerSync.Infrastructure.Data;
using BloggerSync.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BloggerSync.Infrastructure.Blogger;

/// <summary>
/// Two-way sync between local Pages/Posts and Blogger.
/// The app is the master of the hierarchy: a pull never changes the Topic of an item it already knows,
/// and never creates Categories, SubCategories or Topics.
/// </summary>
public class BloggerSyncService(
    AppDbContext db,
    IBloggerGateway gateway,
    IBloggerAuthService auth,
    IOptions<BloggerOptions> options,
    ILogger<BloggerSyncService> logger) : IBloggerSyncService
{
    private const string NotConnected = "Not connected to Blogger";

    private async Task<bool> CanSyncAsync(CancellationToken ct) =>
        !string.IsNullOrWhiteSpace(options.Value.BlogId) && await auth.IsConnectedAsync(ct);

    // ---------- push ----------

    public async Task<bool> PushPostAsync(int postId, CancellationToken ct)
    {
        var post = await db.Posts.FirstOrDefaultAsync(p => p.Id == postId, ct) ?? throw new NotFoundException("Post", postId);
        if (!await CanSyncAsync(ct)) { await LogAsync(SyncDirection.Push, "Post", postId, SyncResult.Skipped, NotConnected, ct); return false; }

        var path = await db.GetTopicPathAsync(post.TopicId, ct) ?? throw new NotFoundException("Topic", post.TopicId);
        var input = new RemoteItemInput(post.Title, HierarchyMarker.Add(post.ContentHtml, path),
            LabelMapper.BuildLabels(path, post.TagList), post.Status != ContentStatus.Published);

        return await RunAsync(post, "Post", SyncDirection.Push, async () =>
        {
            RemoteItem remote;
            if (post.BloggerPostId is null) remote = await gateway.InsertPostAsync(input, ct);
            else
            {
                try { remote = await gateway.UpdatePostAsync(post.BloggerPostId, input, ct); }
                catch (Google.GoogleApiException e) when (e.HttpStatusCode == System.Net.HttpStatusCode.NotFound)
                {
                    // Deleted on Blogger: create it again.
                    remote = await gateway.InsertPostAsync(input, ct);
                }
                remote = await AlignPostStatusAsync(remote, post.Status, ct);
            }
            post.BloggerPostId = remote.Id;
            post.BloggerUrl = remote.Url ?? post.BloggerUrl;
            if (post.Status == ContentStatus.Published && post.PublishedAt is null) post.PublishedAt = remote.Published ?? DateTime.UtcNow;
            return remote.Updated;
        }, ct);
    }

    private async Task<RemoteItem> AlignPostStatusAsync(RemoteItem remote, ContentStatus local, CancellationToken ct) =>
        (local == ContentStatus.Published, remote.IsDraft) switch
        {
            (true, true) => await gateway.PublishPostAsync(remote.Id, ct),
            (false, false) => await gateway.RevertPostAsync(remote.Id, ct),
            _ => remote
        };

    public async Task<bool> PushPageAsync(int pageId, CancellationToken ct)
    {
        var page = await db.Pages.FirstOrDefaultAsync(p => p.Id == pageId, ct) ?? throw new NotFoundException("Page", pageId);
        if (!await CanSyncAsync(ct)) { await LogAsync(SyncDirection.Push, "Page", pageId, SyncResult.Skipped, NotConnected, ct); return false; }

        var path = await db.GetTopicPathAsync(page.TopicId, ct) ?? throw new NotFoundException("Topic", page.TopicId);
        var input = new RemoteItemInput(page.Title, HierarchyMarker.Add(page.ContentHtml, path), [],
            page.Status != ContentStatus.Published);

        return await RunAsync(page, "Page", SyncDirection.Push, async () =>
        {
            RemoteItem remote;
            if (page.BloggerPageId is null) remote = await gateway.InsertPageAsync(input, ct);
            else
            {
                try { remote = await gateway.UpdatePageAsync(page.BloggerPageId, input, ct); }
                catch (Google.GoogleApiException e) when (e.HttpStatusCode == System.Net.HttpStatusCode.NotFound)
                {
                    remote = await gateway.InsertPageAsync(input, ct);
                }
                remote = (page.Status == ContentStatus.Published, remote.IsDraft) switch
                {
                    (true, true) => await gateway.PublishPageAsync(remote.Id, ct),
                    (false, false) => await gateway.RevertPageAsync(remote.Id, ct),
                    _ => remote
                };
            }
            page.BloggerPageId = remote.Id;
            page.BloggerUrl = remote.Url ?? page.BloggerUrl;
            return remote.Updated;
        }, ct);
    }

    public async Task<bool> RevertPostAsync(int postId, CancellationToken ct)
    {
        var post = await db.Posts.FirstOrDefaultAsync(p => p.Id == postId, ct) ?? throw new NotFoundException("Post", postId);
        if (post.BloggerPostId is null) return true;
        if (!await CanSyncAsync(ct)) { await LogAsync(SyncDirection.Revert, "Post", postId, SyncResult.Skipped, NotConnected, ct); return false; }
        return await RunAsync(post, "Post", SyncDirection.Revert, async () =>
        {
            var remote = await gateway.RevertPostAsync(post.BloggerPostId, ct);
            post.BloggerUrl = remote.Url ?? post.BloggerUrl;
            return remote.Updated;
        }, ct);
    }

    public async Task<bool> RevertPageAsync(int pageId, CancellationToken ct)
    {
        var page = await db.Pages.FirstOrDefaultAsync(p => p.Id == pageId, ct) ?? throw new NotFoundException("Page", pageId);
        if (page.BloggerPageId is null) return true;
        if (!await CanSyncAsync(ct)) { await LogAsync(SyncDirection.Revert, "Page", pageId, SyncResult.Skipped, NotConnected, ct); return false; }
        return await RunAsync(page, "Page", SyncDirection.Revert, async () =>
        {
            var remote = await gateway.RevertPageAsync(page.BloggerPageId, ct);
            page.BloggerUrl = remote.Url ?? page.BloggerUrl;
            return remote.Updated;
        }, ct);
    }

    public async Task DeleteRemotePostAsync(string bloggerPostId, CancellationToken ct)
    {
        if (!await CanSyncAsync(ct)) throw new BloggerNotConnectedException("Connect Blogger to delete the Blogger copy, or delete locally only.");
        await gateway.DeletePostAsync(bloggerPostId, ct);
        await LogAsync(SyncDirection.Push, "Post", null, SyncResult.Success, $"Deleted Blogger post {bloggerPostId}", ct);
    }

    public async Task DeleteRemotePageAsync(string bloggerPageId, CancellationToken ct)
    {
        if (!await CanSyncAsync(ct)) throw new BloggerNotConnectedException("Connect Blogger to delete the Blogger copy, or delete locally only.");
        await gateway.DeletePageAsync(bloggerPageId, ct);
        await LogAsync(SyncDirection.Push, "Page", null, SyncResult.Success, $"Deleted Blogger page {bloggerPageId}", ct);
    }

    /// <summary>
    /// Runs one remote operation; records LastSyncedAt or SyncError and a log row. Never throws for API errors.
    /// <paramref name="op"/> returns Blogger's "updated" time: LastSyncedAt is never earlier than it, so a clock
    /// slightly behind Google's does not make the item look "changed on Blogger" right after a push.
    /// </summary>
    private async Task<bool> RunAsync(IContentItem item, string type, SyncDirection direction, Func<Task<DateTime?>> op, CancellationToken ct)
    {
        try
        {
            var remoteUpdated = await op();
            var now = DateTime.UtcNow;
            item.LastSyncedAt = remoteUpdated > now ? remoteUpdated : now;
            item.SyncError = null;
            db.SyncLogs.Add(NewLog(direction, type, item.Id, SyncResult.Success, item.BloggerUrl));
            await db.SaveChangesAsync(ct);
            return true;
        }
        catch (Exception e) when (e is Google.GoogleApiException or HttpRequestException or BloggerNotConnectedException
                                      or Google.Apis.Auth.OAuth2.Responses.TokenResponseException)
        {
            logger.LogWarning(e, "Blogger {Direction} failed for {Type} {Id}", direction, type, item.Id);
            var message = e is Google.GoogleApiException g ? g.Error?.Message ?? g.Message : e.Message;
            item.SyncError = Truncate(message, 2000);
            db.SyncLogs.Add(NewLog(direction, type, item.Id, SyncResult.Failed, message));
            await db.SaveChangesAsync(ct);
            return false;
        }
    }

    // ---------- push all ----------

    public async Task<SyncSummaryDto> PushAllAsync(CancellationToken ct)
    {
        if (!await CanSyncAsync(ct)) throw new BloggerNotConnectedException("Connect Blogger before pushing.");
        var summary = new SyncSummaryDto();

        var posts = await db.Posts.AsNoTracking().Where(p => p.Status == ContentStatus.Published).ToListAsync(ct);
        foreach (var p in posts.Where(p => SyncStateCalculator.Calculate(p) is SyncState.Pending or SyncState.Error))
        {
            if (await PushPostAsync(p.Id, ct)) summary.Pushed++;
            else { summary.Failed++; summary.Messages.Add($"Post '{p.Title}' failed."); }
        }
        var pages = await db.Pages.AsNoTracking().Where(p => p.Status == ContentStatus.Published).ToListAsync(ct);
        foreach (var p in pages.Where(p => SyncStateCalculator.Calculate(p) is SyncState.Pending or SyncState.Error))
        {
            if (await PushPageAsync(p.Id, ct)) summary.Pushed++;
            else { summary.Failed++; summary.Messages.Add($"Page '{p.Title}' failed."); }
        }
        summary.Unchanged = posts.Count + pages.Count - summary.Pushed - summary.Failed;

        await LogAsync(SyncDirection.Push, "Batch", null, summary.Failed == 0 ? SyncResult.Success : SyncResult.Failed,
            $"Push all: {summary.Pushed} pushed, {summary.Failed} failed, {summary.Unchanged} already up to date", ct);
        return summary;
    }

    // ---------- pull all ----------

    public async Task<SyncSummaryDto> PullAllAsync(CancellationToken ct)
    {
        if (!await CanSyncAsync(ct)) throw new BloggerNotConnectedException("Connect Blogger before pulling.");
        var summary = new SyncSummaryDto();
        var topics = await db.GetTopicPathsAsync(ct);
        var byTopic = topics.ToDictionary(t => t.TopicId);

        try
        {
            await foreach (var remote in gateway.ListPostsAsync(true, ct)) await ApplyPostAsync(remote, topics, byTopic, summary, false, ct);
            await foreach (var remote in gateway.ListPagesAsync(true, ct)) await ApplyPageAsync(remote, topics, summary, false, ct);
        }
        catch (Exception e) when (e is Google.GoogleApiException or HttpRequestException
                                      or Google.Apis.Auth.OAuth2.Responses.TokenResponseException)
        {
            summary.Failed++;
            summary.Messages.Add("Blogger request failed: " + e.Message);
            logger.LogWarning(e, "Pull from Blogger failed");
        }

        await LogAsync(SyncDirection.Pull, "Batch", null, summary.Failed == 0 ? SyncResult.Success : SyncResult.Failed,
            $"Pull all: {summary.Created} created, {summary.Updated} updated, {summary.Unchanged} unchanged, {summary.Conflicts} conflicts", ct);
        return summary;
    }

    /// <summary>Allowance for clock differences between this PC and Google.</summary>
    private static readonly TimeSpan ClockTolerance = TimeSpan.FromSeconds(5);

    /// <summary>True when the remote changed after our last sync.</summary>
    private static bool RemoteChanged(RemoteItem r, DateTime? lastSynced) =>
        lastSynced is null || (r.Updated ?? DateTime.MaxValue) > lastSynced.Value + ClockTolerance;

    private static bool LocalChanged(IContentItem item) =>
        item.LastSyncedAt is null || item.UpdatedAt > item.LastSyncedAt.Value.AddSeconds(1);

    /// <summary>Imports or updates one remote post. With <paramref name="force"/> (manual pull) Blogger always wins.</summary>
    private async Task<int> ApplyPostAsync(RemoteItem r, List<TopicPath> topics, Dictionary<int, TopicPath> byTopic,
        SyncSummaryDto summary, bool force, CancellationToken ct)
    {
        var local = await db.Posts.FirstOrDefaultAsync(p => p.BloggerPostId == r.Id, ct);
        var status = r.IsDraft ? ContentStatus.Draft : ContentStatus.Published;

        if (local is not null)
        {
            if (!force && !RemoteChanged(r, local.LastSyncedAt)) { summary.Unchanged++; return local.Id; }
            if (!force && LocalChanged(local))
            {
                summary.Conflicts++;
                summary.Messages.Add($"Conflict: post '{local.Title}' changed both here and on Blogger. Kept the local copy; use Sync to overwrite Blogger.");
                db.SyncLogs.Add(NewLog(SyncDirection.Pull, "Post", local.Id, SyncResult.Conflict, "Changed on both sides"));
                await db.SaveChangesAsync(ct);
                return local.Id;
            }
            // Keep the local Topic: only hierarchy labels of the current path are dropped, the rest become tags.
            var hierarchyLabels = LabelMapper.BuildLabels(byTopic[local.TopicId], []).ToHashSet(StringComparer.OrdinalIgnoreCase);
            local.Title = string.IsNullOrWhiteSpace(r.Title) ? "(untitled)" : r.Title;
            local.ContentHtml = HierarchyMarker.Strip(r.Content);
            var tags = r.Labels.Where(l => !hierarchyLabels.Contains(l)).ToList();
            local.Tags = tags.Count == 0 ? null : string.Join(",", tags);
            if (local.Status != ContentStatus.Submitted || status == ContentStatus.Published) local.Status = status;
            local.PublishedAt = status == ContentStatus.Published ? r.Published ?? local.PublishedAt : local.PublishedAt;
            local.BloggerUrl = r.Url ?? local.BloggerUrl;
            local.LastSyncedAt = DateTime.UtcNow;
            local.SyncError = null;
            db.SyncLogs.Add(NewLog(SyncDirection.Pull, "Post", local.Id, SyncResult.Success, "Updated from Blogger"));
            await db.SaveChangesAsync(ct);
            summary.Updated++;
            return local.Id;
        }

        var marker = HierarchyMarker.Find(r.Content, topics);
        var resolution = LabelMapper.Resolve(r.Labels, topics);
        var topicId = marker?.TopicId ?? resolution.TopicId;
        var tagList = marker is null
            ? resolution.Tags
            : r.Labels.Where(l => !LabelMapper.BuildLabels(marker, []).Contains(l, StringComparer.OrdinalIgnoreCase)).ToList();
        var content = HierarchyMarker.Strip(r.Content);
        var post = new Post
        {
            TopicId = topicId, Title = string.IsNullOrWhiteSpace(r.Title) ? "(untitled)" : r.Title, ContentHtml = content,
            Excerpt = TextHelper.Excerpt(content), Tags = tagList.Count == 0 ? null : string.Join(",", tagList),
            Status = status, PublishedAt = status == ContentStatus.Published ? r.Published : null,
            BloggerPostId = r.Id, BloggerUrl = r.Url, LastSyncedAt = DateTime.UtcNow,
            Slug = await SlugHelper.MakeUniqueAsync(SlugHelper.Slugify(r.Title), s => db.Posts.AnyAsync(p => p.Slug == s, ct))
        };
        db.Posts.Add(post);
        await db.SaveChangesAsync(ct);
        post.LastSyncedAt = post.UpdatedAt;
        db.SyncLogs.Add(NewLog(SyncDirection.Pull, "Post", post.Id, SyncResult.Success,
            topicId == KnownIds.UncategorizedTopicId ? "Imported to Uncategorized" : "Imported"));
        await db.SaveChangesAsync(ct);
        summary.Created++;
        return post.Id;
    }

    private async Task<int> ApplyPageAsync(RemoteItem r, List<TopicPath> topics, SyncSummaryDto summary, bool force, CancellationToken ct)
    {
        var local = await db.Pages.FirstOrDefaultAsync(p => p.BloggerPageId == r.Id, ct);
        var status = r.IsDraft ? ContentStatus.Draft : ContentStatus.Published;

        if (local is not null)
        {
            if (!force && !RemoteChanged(r, local.LastSyncedAt)) { summary.Unchanged++; return local.Id; }
            if (!force && LocalChanged(local))
            {
                summary.Conflicts++;
                summary.Messages.Add($"Conflict: page '{local.Title}' changed both here and on Blogger. Kept the local copy; use Sync to overwrite Blogger.");
                db.SyncLogs.Add(NewLog(SyncDirection.Pull, "Page", local.Id, SyncResult.Conflict, "Changed on both sides"));
                await db.SaveChangesAsync(ct);
                return local.Id;
            }
            local.Title = string.IsNullOrWhiteSpace(r.Title) ? "(untitled)" : r.Title;
            local.ContentHtml = HierarchyMarker.Strip(r.Content);
            if (local.Status != ContentStatus.Submitted || status == ContentStatus.Published) local.Status = status;
            local.BloggerUrl = r.Url ?? local.BloggerUrl;
            local.LastSyncedAt = DateTime.UtcNow;
            local.SyncError = null;
            db.SyncLogs.Add(NewLog(SyncDirection.Pull, "Page", local.Id, SyncResult.Success, "Updated from Blogger"));
            await db.SaveChangesAsync(ct);
            summary.Updated++;
            return local.Id;
        }

        // Blogger Pages have no labels: only the hidden marker can place them.
        var topicId = HierarchyMarker.Find(r.Content, topics)?.TopicId ?? KnownIds.UncategorizedTopicId;
        var content = HierarchyMarker.Strip(r.Content);
        var order = await db.Pages.Where(p => p.TopicId == topicId).MaxAsync(p => (int?)p.DisplayOrder, ct) ?? 0;
        var page = new Page
        {
            TopicId = topicId, Title = string.IsNullOrWhiteSpace(r.Title) ? "(untitled)" : r.Title, ContentHtml = content,
            Summary = TextHelper.Excerpt(content), DisplayOrder = order + 1, Status = status,
            BloggerPageId = r.Id, BloggerUrl = r.Url, LastSyncedAt = DateTime.UtcNow,
            Slug = await SlugHelper.MakeUniqueAsync(SlugHelper.Slugify(r.Title), s => db.Pages.AnyAsync(p => p.Slug == s, ct))
        };
        db.Pages.Add(page);
        await db.SaveChangesAsync(ct);
        page.LastSyncedAt = page.UpdatedAt;
        db.SyncLogs.Add(NewLog(SyncDirection.Pull, "Page", page.Id, SyncResult.Success,
            topicId == KnownIds.UncategorizedTopicId ? "Imported to Uncategorized" : "Imported"));
        await db.SaveChangesAsync(ct);
        summary.Created++;
        return page.Id;
    }

    // ---------- manual pull of one item ----------

    public async Task<PullItemResultDto> PullPostAsync(string bloggerPostId, CancellationToken ct)
    {
        if (!await CanSyncAsync(ct)) throw new BloggerNotConnectedException("Connect Blogger before pulling.");
        var remote = await gateway.GetPostAsync(bloggerPostId, ct) ?? throw new NotFoundException("Blogger post", bloggerPostId);
        var topics = await db.GetTopicPathsAsync(ct);
        var summary = new SyncSummaryDto();
        var id = await ApplyPostAsync(remote, topics, topics.ToDictionary(t => t.TopicId), summary, true, ct);
        return new PullItemResultDto("post", id, summary.Created > 0 ? "Created" : "Updated");
    }

    public async Task<PullItemResultDto> PullPageAsync(string bloggerPageId, CancellationToken ct)
    {
        if (!await CanSyncAsync(ct)) throw new BloggerNotConnectedException("Connect Blogger before pulling.");
        var remote = await gateway.GetPageAsync(bloggerPageId, ct) ?? throw new NotFoundException("Blogger page", bloggerPageId);
        var topics = await db.GetTopicPathsAsync(ct);
        var summary = new SyncSummaryDto();
        var id = await ApplyPageAsync(remote, topics, summary, true, ct);
        return new PullItemResultDto("page", id, summary.Created > 0 ? "Created" : "Updated");
    }

    // ---------- compare ----------

    public async Task<SyncCompareDto> CompareAsync(CancellationToken ct)
    {
        if (!await CanSyncAsync(ct)) throw new BloggerNotConnectedException("Connect Blogger to compare with your blog.");
        var paths = (await db.GetTopicPathsAsync(ct)).ToDictionary(t => t.TopicId, t => t.Display);
        var posts = await db.Posts.AsNoTracking().ToListAsync(ct);
        var pages = await db.Pages.AsNoTracking().ToListAsync(ct);

        var remotePosts = new Dictionary<string, RemoteItem>();
        await foreach (var r in gateway.ListPostsAsync(false, ct)) remotePosts[r.Id] = r;
        var remotePages = new Dictionary<string, RemoteItem>();
        await foreach (var r in gateway.ListPagesAsync(false, ct)) remotePages[r.Id] = r;

        var items = new List<SyncCompareItemDto>();
        Compare("post", posts, remotePosts, paths, items);
        Compare("page", pages, remotePages, paths, items);

        var ordered = items.OrderBy(i => i.State switch
            {
                CompareState.Conflict => 0, CompareState.BlogChanged => 1, CompareState.Local => 2,
                CompareState.BlogOnly => 3, _ => 4
            })
            .ThenBy(i => i.Kind).ThenBy(i => i.Title, StringComparer.OrdinalIgnoreCase).ToList();
        int Count(CompareState s) => ordered.Count(i => i.State == s);
        return new SyncCompareDto(DateTime.UtcNow,
            new CompareCountsDto(Count(CompareState.Synced), Count(CompareState.Local), Count(CompareState.BlogOnly),
                Count(CompareState.BlogChanged), Count(CompareState.Conflict)),
            ordered);
    }

    private static void Compare(string kind, IEnumerable<IContentItem> locals, Dictionary<string, RemoteItem> remotes,
        Dictionary<int, string> paths, List<SyncCompareItemDto> items)
    {
        var matched = new HashSet<string>();
        foreach (var item in locals)
        {
            RemoteItem? r = null;
            if (item.BloggerId is not null && remotes.TryGetValue(item.BloggerId, out var found)) { r = found; matched.Add(found.Id); }
            var (state, detail) = Classify(item, r);
            items.Add(new SyncCompareItemDto(kind, item.Id, item.BloggerId, item.Title, paths.GetValueOrDefault(item.TopicId),
                item.Status, r?.IsDraft, item.UpdatedAt, r?.Updated, item.LastSyncedAt, r?.Url ?? item.BloggerUrl, state, detail));
        }
        foreach (var r in remotes.Values.Where(r => !matched.Contains(r.Id)))
            items.Add(new SyncCompareItemDto(kind, null, r.Id, string.IsNullOrWhiteSpace(r.Title) ? "(untitled)" : r.Title, null,
                null, r.IsDraft, null, r.Updated, null, r.Url, CompareState.BlogOnly,
                r.IsDraft ? "Draft on Blogger, not in the app" : "On Blogger, not in the app"));
    }

    private static (CompareState, string) Classify(IContentItem item, RemoteItem? r)
    {
        if (item.BloggerId is null) return (CompareState.Local, "Only in the app, never pushed");
        if (r is null) return (CompareState.Local, "Not found on Blogger (deleted there?). Push creates it again");
        var localChanged = LocalChanged(item) || item.SyncError is not null;
        var remoteChanged = RemoteChanged(r, item.LastSyncedAt);
        return (localChanged, remoteChanged) switch
        {
            (true, true) => (CompareState.Conflict, "Changed here and on Blogger since the last sync"),
            (true, false) => (CompareState.Local, item.SyncError is not null ? "Last push failed: " + item.SyncError : "Changed here, not pushed yet"),
            (false, true) => (CompareState.BlogChanged, "Changed on Blogger, not pulled yet"),
            _ => (CompareState.Synced, "Same here and on Blogger")
        };
    }

    // ---------- log ----------

    public async Task<IReadOnlyList<SyncLogDto>> GetLogAsync(int take, CancellationToken ct) =>
        await db.SyncLogs.AsNoTracking().OrderByDescending(l => l.Id).Take(Math.Clamp(take, 1, 500))
            .Select(l => new SyncLogDto(l.Id, l.StartedAt, l.Direction, l.EntityType, l.EntityId, l.Result, l.Message))
            .ToListAsync(ct);

    private static SyncLog NewLog(SyncDirection d, string type, int? id, SyncResult r, string? message) =>
        new() { StartedAt = DateTime.UtcNow, Direction = d, EntityType = type, EntityId = id, Result = r, Message = Truncate(message, 2000) };

    private async Task LogAsync(SyncDirection d, string type, int? id, SyncResult r, string? message, CancellationToken ct)
    {
        db.SyncLogs.Add(NewLog(d, type, id, r, message));
        await db.SaveChangesAsync(ct);
    }

    private static string? Truncate(string? s, int max) => s is null || s.Length <= max ? s : s[..max];
}
