using System.Security.Cryptography;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using BloggerSync.Infrastructure.Blogger;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace BloggerSync.Api.Controllers;

[ApiController]
[Route("api/blogger-sync")]
[Tags("Blogger sync")]
public class BloggerSyncController(
    IBloggerAuthService auth,
    IBloggerStatusService status,
    IBloggerSyncService sync,
    IMemoryCache cache,
    IOptions<BloggerOptions> options) : ControllerBase
{
    private const string StatePrefix = "oauth-state:";

    /// <summary>Connection state, BlogId check and pending/error counts.</summary>
    [HttpGet("status")]
    public Task<BloggerStatusDto> Status(CancellationToken ct) => status.GetStatusAsync(ct);

    /// <summary>Google consent URL; the browser goes there, then Google calls oauth/callback.</summary>
    [HttpGet("connect")]
    public ConnectUrlDto Connect()
    {
        var state = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
        cache.Set(StatePrefix + state, true, TimeSpan.FromMinutes(10));
        return new ConnectUrlDto(auth.GetConnectUrl(state));
    }

    /// <summary>OAuth redirect target. Stores the token and returns to the frontend settings page.</summary>
    [HttpGet("oauth/callback")]
    public async Task<IActionResult> Callback([FromQuery] string? code, [FromQuery] string? state, [FromQuery] string? error,
        CancellationToken ct)
    {
        var back = options.Value.FrontendUrl.TrimEnd('/') + "/settings/blogger";
        if (!string.IsNullOrEmpty(error)) return Redirect($"{back}?error={Uri.EscapeDataString(error)}");
        if (string.IsNullOrEmpty(state) || !cache.TryGetValue(StatePrefix + state, out _))
            return Redirect($"{back}?error=invalid_state");
        cache.Remove(StatePrefix + state);
        if (string.IsNullOrEmpty(code)) return Redirect($"{back}?error=missing_code");

        await auth.ExchangeCodeAsync(code, ct);
        return Redirect($"{back}?connected=1");
    }

    [HttpPost("disconnect")]
    public async Task<IActionResult> Disconnect(CancellationToken ct)
    {
        await auth.DisconnectAsync(ct);
        return NoContent();
    }

    /// <summary>Imports Blogger posts and pages. Known items keep their Topic; new ones are placed by marker/labels or go to Uncategorized.</summary>
    [HttpPost("pull-all")]
    public Task<SyncSummaryDto> PullAll(CancellationToken ct) => sync.PullAllAsync(ct);

    /// <summary>
    /// Reads Blogger and compares it with the app. Each item is Synced, Local (only here or changed here),
    /// BlogOnly (on Blogger, not imported), BlogChanged (changed on Blogger) or Conflict (changed on both).
    /// </summary>
    [HttpGet("compare")]
    public Task<SyncCompareDto> Compare(CancellationToken ct) => sync.CompareAsync(ct);

    /// <summary>Manual pull of one Blogger post into the app. Overwrites the local copy if it exists.</summary>
    [HttpPost("pull/post/{bloggerId}")]
    public Task<PullItemResultDto> PullPost(string bloggerId, CancellationToken ct) => sync.PullPostAsync(bloggerId, ct);

    /// <summary>Manual pull of one Blogger page into the app. Overwrites the local copy if it exists.</summary>
    [HttpPost("pull/page/{bloggerId}")]
    public Task<PullItemResultDto> PullPage(string bloggerId, CancellationToken ct) => sync.PullPageAsync(bloggerId, ct);

    /// <summary>Pushes every Published item that is Pending or in Error.</summary>
    [HttpPost("push-all")]
    public Task<SyncSummaryDto> PushAll(CancellationToken ct) => sync.PushAllAsync(ct);

    [HttpGet("log")]
    public Task<IReadOnlyList<SyncLogDto>> Log([FromQuery] int take = 50, CancellationToken ct = default) => sync.GetLogAsync(take, ct);
}
