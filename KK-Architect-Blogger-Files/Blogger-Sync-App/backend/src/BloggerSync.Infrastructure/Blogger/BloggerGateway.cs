using System.Globalization;
using System.Runtime.CompilerServices;
using BloggerSync.Application.Common;
using BloggerSync.Application.Sync;
using Google.Apis.Blogger.v3;
using Google.Apis.Blogger.v3.Data;
using Microsoft.Extensions.Options;
using BPage = Google.Apis.Blogger.v3.Data.Page;

namespace BloggerSync.Infrastructure.Blogger;

/// <summary>Blogger API v3 calls (Google.Apis.Blogger.v3).</summary>
public class BloggerGateway(BloggerAuthService auth, IOptions<BloggerOptions> options) : IBloggerGateway
{
    private string BlogId => string.IsNullOrWhiteSpace(options.Value.BlogId)
        ? throw new BloggerNotConnectedException("Blogger:BlogId is not set in appsettings.json.")
        : options.Value.BlogId!;

    private Task<BloggerService> Svc(CancellationToken ct) => auth.CreateServiceAsync(ct);

    public async Task<RemoteBlog> GetBlogAsync(CancellationToken ct)
    {
        var svc = await Svc(ct);
        var blog = await svc.Blogs.Get(BlogId).ExecuteAsync(ct);
        long? all = null, last30 = null;
        try
        {
            foreach (var range in new[] { PageViewsResource.GetRequest.RangeEnum.All, PageViewsResource.GetRequest.RangeEnum.Value30DAYS })
            {
                var req = svc.PageViews.Get(BlogId);
                req.Range = range;
                var views = await req.ExecuteAsync(ct);
                var count = views.Counts?.FirstOrDefault()?.Count;
                if (range == PageViewsResource.GetRequest.RangeEnum.All) all = count; else last30 = count;
            }
        }
        catch (Google.GoogleApiException)
        {
            // Page views need admin rights on the blog; leave them empty otherwise.
        }
        return new RemoteBlog(blog.Id, blog.Name, blog.Url, all, last30);
    }

    // ---------- Posts ----------

    public async Task<RemoteItem> InsertPostAsync(RemoteItemInput input, CancellationToken ct)
    {
        var svc = await Svc(ct);
        var req = svc.Posts.Insert(new Post { Title = input.Title, Content = input.Content, Labels = input.Labels.ToList() }, BlogId);
        req.IsDraft = input.AsDraft;
        return Map(await req.ExecuteAsync(ct));
    }

    public async Task<RemoteItem> UpdatePostAsync(string postId, RemoteItemInput input, CancellationToken ct)
    {
        var svc = await Svc(ct);
        var body = new Post { Title = input.Title, Content = input.Content, Labels = input.Labels.ToList() };
        return Map(await svc.Posts.Patch(body, BlogId, postId).ExecuteAsync(ct));
    }

    public async Task<RemoteItem> PublishPostAsync(string postId, CancellationToken ct) =>
        Map(await (await Svc(ct)).Posts.Publish(BlogId, postId).ExecuteAsync(ct));

    public async Task<RemoteItem> RevertPostAsync(string postId, CancellationToken ct) =>
        Map(await (await Svc(ct)).Posts.Revert(BlogId, postId).ExecuteAsync(ct));

    public async Task DeletePostAsync(string postId, CancellationToken ct) =>
        await (await Svc(ct)).Posts.Delete(BlogId, postId).ExecuteAsync(ct);

    public async Task<RemoteItem?> GetPostAsync(string postId, CancellationToken ct)
    {
        var req = (await Svc(ct)).Posts.Get(BlogId, postId);
        req.View = PostsResource.GetRequest.ViewEnum.ADMIN;
        try { return Map(await req.ExecuteAsync(ct)); }
        catch (Google.GoogleApiException e) when (e.HttpStatusCode == System.Net.HttpStatusCode.NotFound) { return null; }
    }

    public async IAsyncEnumerable<RemoteItem> ListPostsAsync(bool fetchBodies, [EnumeratorCancellation] CancellationToken ct)
    {
        var svc = await Svc(ct);
        // The API takes one status per request: list live posts, then drafts.
        foreach (var status in new[] { PostsResource.ListRequest.StatusEnum.LIVE, PostsResource.ListRequest.StatusEnum.DRAFT })
        {
            string? pageToken = null;
            do
            {
                var req = svc.Posts.List(BlogId);
                req.FetchBodies = fetchBodies;
                req.View = PostsResource.ListRequest.ViewEnum.ADMIN;
                req.Status = status;
                req.MaxResults = 50;
                req.PageToken = pageToken;
                var res = await req.ExecuteAsync(ct);
                foreach (var p in res.Items ?? []) yield return Map(p);
                pageToken = res.NextPageToken;
            } while (!string.IsNullOrEmpty(pageToken));
        }
    }

    // ---------- Pages ----------

    public async Task<RemoteItem> InsertPageAsync(RemoteItemInput input, CancellationToken ct)
    {
        var svc = await Svc(ct);
        var req = svc.Pages.Insert(new BPage { Title = input.Title, Content = input.Content }, BlogId);
        req.IsDraft = input.AsDraft;
        return Map(await req.ExecuteAsync(ct));
    }

    public async Task<RemoteItem> UpdatePageAsync(string pageId, RemoteItemInput input, CancellationToken ct)
    {
        var svc = await Svc(ct);
        return Map(await svc.Pages.Patch(new BPage { Title = input.Title, Content = input.Content }, BlogId, pageId).ExecuteAsync(ct));
    }

    public async Task<RemoteItem> PublishPageAsync(string pageId, CancellationToken ct) =>
        Map(await (await Svc(ct)).Pages.Publish(BlogId, pageId).ExecuteAsync(ct));

    public async Task<RemoteItem> RevertPageAsync(string pageId, CancellationToken ct) =>
        Map(await (await Svc(ct)).Pages.Revert(BlogId, pageId).ExecuteAsync(ct));

    public async Task DeletePageAsync(string pageId, CancellationToken ct) =>
        await (await Svc(ct)).Pages.Delete(BlogId, pageId).ExecuteAsync(ct);

    public async Task<RemoteItem?> GetPageAsync(string pageId, CancellationToken ct)
    {
        var req = (await Svc(ct)).Pages.Get(BlogId, pageId);
        req.View = PagesResource.GetRequest.ViewEnum.ADMIN;
        try { return Map(await req.ExecuteAsync(ct)); }
        catch (Google.GoogleApiException e) when (e.HttpStatusCode == System.Net.HttpStatusCode.NotFound) { return null; }
    }

    public async IAsyncEnumerable<RemoteItem> ListPagesAsync(bool fetchBodies, [EnumeratorCancellation] CancellationToken ct)
    {
        var svc = await Svc(ct);
        foreach (var status in new[] { PagesResource.ListRequest.StatusEnum.LIVE, PagesResource.ListRequest.StatusEnum.DRAFT })
        {
            var req = svc.Pages.List(BlogId);
            req.FetchBodies = fetchBodies;
            req.View = PagesResource.ListRequest.ViewEnum.ADMIN;
            req.Status = status;
            var res = await req.ExecuteAsync(ct);
            foreach (var p in res.Items ?? []) yield return Map(p);
        }
    }

    // ---------- mapping ----------

    private static RemoteItem Map(Post p) => new(p.Id, p.Title ?? string.Empty, p.Content ?? string.Empty,
        (IReadOnlyList<string>?)p.Labels?.ToList() ?? [], p.Url, IsDraft(p.Status), Date(p.Published), Date(p.Updated));

    private static RemoteItem Map(BPage p) => new(p.Id, p.Title ?? string.Empty, p.Content ?? string.Empty,
        [], p.Url, IsDraft(p.Status), Date(p.Published), Date(p.Updated));

    private static bool IsDraft(string? status) => string.Equals(status, "DRAFT", StringComparison.OrdinalIgnoreCase);

    private static DateTime? Date(object? value) => value switch
    {
        null => null,
        DateTime d => d.ToUniversalTime(),
        DateTimeOffset o => o.UtcDateTime,
        string s when DateTimeOffset.TryParse(s, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var o) => o.UtcDateTime,
        _ => null
    };
}
