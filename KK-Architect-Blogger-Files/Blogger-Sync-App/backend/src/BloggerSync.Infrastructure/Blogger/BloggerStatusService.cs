using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using BloggerSync.Application.Sync;
using BloggerSync.Domain.Enums;
using BloggerSync.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace BloggerSync.Infrastructure.Blogger;

public class BloggerStatusService(AppDbContext db, IBloggerAuthService auth, IBloggerGateway gateway,
    IOptions<BloggerOptions> options) : IBloggerStatusService
{
    public async Task<BloggerStatusDto> GetStatusAsync(CancellationToken ct)
    {
        var o = options.Value;
        var connected = await auth.IsConnectedAsync(ct);
        bool verified = false;
        string? name = null, url = null, error = null;

        if (!auth.IsConfigured) error = "Google OAuth client is not configured (Blogger:ClientId / ClientSecret).";
        else if (string.IsNullOrWhiteSpace(o.BlogId)) error = "Blogger:BlogId is not set.";
        else if (connected)
        {
            try
            {
                var blog = await gateway.GetBlogAsync(ct);
                (verified, name, url) = (true, blog.Name, blog.Url);
            }
            catch (Exception e) when (e is Google.GoogleApiException or HttpRequestException
                                          or Google.Apis.Auth.OAuth2.Responses.TokenResponseException)
            {
                error = e is Google.GoogleApiException g ? g.Error?.Message ?? g.Message : e.Message;
            }
        }

        var (pending, errors) = await CountsAsync(db, ct);
        var lastSync = await db.SyncLogs.Where(l => l.Result == SyncResult.Success)
            .MaxAsync(l => (DateTime?)l.StartedAt, ct);

        return new BloggerStatusDto(auth.IsConfigured, connected, o.BlogId, verified, name, url, error, lastSync, pending, errors);
    }

    /// <summary>Pending = published items not yet on Blogger or edited since last sync.</summary>
    public static async Task<(int Pending, int Errors)> CountsAsync(AppDbContext db, CancellationToken ct)
    {
        var posts = await db.Posts.AsNoTracking()
            .Select(p => new { p.BloggerPostId, p.Status, p.LastSyncedAt, p.UpdatedAt, p.SyncError }).ToListAsync(ct);
        var pages = await db.Pages.AsNoTracking()
            .Select(p => new { BloggerPostId = p.BloggerPageId, p.Status, p.LastSyncedAt, p.UpdatedAt, p.SyncError }).ToListAsync(ct);
        var states = posts.Concat(pages)
            .Select(x => SyncStateCalculator.Calculate(x.BloggerPostId, x.Status, x.LastSyncedAt, x.UpdatedAt, x.SyncError))
            .ToList();
        return (states.Count(s => s == SyncState.Pending), states.Count(s => s == SyncState.Error));
    }
}
