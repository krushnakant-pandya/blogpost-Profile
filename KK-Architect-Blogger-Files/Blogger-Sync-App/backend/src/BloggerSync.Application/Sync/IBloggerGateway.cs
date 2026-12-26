namespace BloggerSync.Application.Sync;

/// <summary>Remote item as returned by Blogger (post or page).</summary>
public record RemoteItem(
    string Id, string Title, string Content, IReadOnlyList<string> Labels,
    string? Url, bool IsDraft, DateTime? Published, DateTime? Updated);

/// <summary>Values sent to Blogger on insert/update.</summary>
public record RemoteItemInput(string Title, string Content, IReadOnlyList<string> Labels, bool AsDraft);

public record RemoteBlog(string Id, string Name, string? Url, long? PageViewsAllTime, long? PageViews30Days);

/// <summary>Thin wrapper over the Blogger v3 API so sync logic can be tested without Google.</summary>
public interface IBloggerGateway
{
    Task<RemoteBlog> GetBlogAsync(CancellationToken ct);

    Task<RemoteItem> InsertPostAsync(RemoteItemInput input, CancellationToken ct);
    Task<RemoteItem> UpdatePostAsync(string postId, RemoteItemInput input, CancellationToken ct);
    Task<RemoteItem> PublishPostAsync(string postId, CancellationToken ct);
    Task<RemoteItem> RevertPostAsync(string postId, CancellationToken ct);
    Task DeletePostAsync(string postId, CancellationToken ct);
    Task<RemoteItem?> GetPostAsync(string postId, CancellationToken ct);
    /// <summary>Live and draft posts. Without bodies, Content is empty (faster, for comparing).</summary>
    IAsyncEnumerable<RemoteItem> ListPostsAsync(bool fetchBodies, CancellationToken ct);

    Task<RemoteItem> InsertPageAsync(RemoteItemInput input, CancellationToken ct);
    Task<RemoteItem> UpdatePageAsync(string pageId, RemoteItemInput input, CancellationToken ct);
    Task<RemoteItem> PublishPageAsync(string pageId, CancellationToken ct);
    Task<RemoteItem> RevertPageAsync(string pageId, CancellationToken ct);
    Task DeletePageAsync(string pageId, CancellationToken ct);
    Task<RemoteItem?> GetPageAsync(string pageId, CancellationToken ct);
    IAsyncEnumerable<RemoteItem> ListPagesAsync(bool fetchBodies, CancellationToken ct);
}
