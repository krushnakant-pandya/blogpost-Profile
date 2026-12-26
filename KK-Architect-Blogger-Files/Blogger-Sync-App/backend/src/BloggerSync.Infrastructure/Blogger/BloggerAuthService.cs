using BloggerSync.Application.Common;
using BloggerSync.Application.Interfaces;
using Google.Apis.Auth.OAuth2;
using Google.Apis.Auth.OAuth2.Flows;
using Google.Apis.Auth.OAuth2.Requests;
using Google.Apis.Blogger.v3;
using Google.Apis.Services;
using Microsoft.Extensions.Options;

namespace BloggerSync.Infrastructure.Blogger;

/// <summary>Google OAuth 2.0 (web server flow, offline access) for the single local user.</summary>
public sealed class BloggerAuthService : IBloggerAuthService, IDisposable
{
    /// <summary>The app has one user, so all tokens are stored under this id.</summary>
    public const string UserId = "kb-owner";

    private readonly BloggerOptions _options;
    private readonly GoogleAuthorizationCodeFlow? _flow;

    public BloggerAuthService(IOptions<BloggerOptions> options, EfTokenDataStore store)
    {
        _options = options.Value;
        if (_options.IsConfigured)
        {
            _flow = new GoogleAuthorizationCodeFlow(new GoogleAuthorizationCodeFlow.Initializer
            {
                ClientSecrets = new ClientSecrets { ClientId = _options.ClientId, ClientSecret = _options.ClientSecret },
                Scopes = [BloggerService.Scope.Blogger],
                DataStore = store,
                // Ask every time so Google always returns a refresh token.
                Prompt = "consent"
            });
        }
    }

    public bool IsConfigured => _flow is not null;

    private GoogleAuthorizationCodeFlow Flow =>
        _flow ?? throw new BloggerNotConnectedException(
            "Blogger is not configured. Set Blogger:ClientId and Blogger:ClientSecret (see README).");

    public async Task<bool> IsConnectedAsync(CancellationToken ct)
    {
        if (_flow is null) return false;
        var token = await _flow.LoadTokenAsync(UserId, ct);
        return token is not null && (token.RefreshToken is not null || !token.IsStale);
    }

    public string GetConnectUrl(string state)
    {
        var request = (GoogleAuthorizationCodeRequestUrl)Flow.CreateAuthorizationCodeRequest(_options.RedirectUri);
        request.State = state;
        request.AccessType = "offline";
        request.IncludeGrantedScopes = "true";
        return request.Build().AbsoluteUri;
    }

    public async Task ExchangeCodeAsync(string code, CancellationToken ct) =>
        await Flow.ExchangeCodeForTokenAsync(UserId, code, _options.RedirectUri, ct);

    public async Task DisconnectAsync(CancellationToken ct)
    {
        if (_flow is null) return;
        var token = await _flow.LoadTokenAsync(UserId, ct);
        if (token is not null)
        {
            try { await _flow.RevokeTokenAsync(UserId, token.RefreshToken ?? token.AccessToken, ct); }
            catch (Exception) { /* revoking is best effort; always forget the token locally */ }
        }
        await _flow.DeleteTokenAsync(UserId, ct);
    }

    /// <summary>Authenticated Blogger client; the credential refreshes and re-stores tokens itself.</summary>
    public async Task<BloggerService> CreateServiceAsync(CancellationToken ct)
    {
        var token = await Flow.LoadTokenAsync(UserId, ct)
                    ?? throw new BloggerNotConnectedException("Blogger is not connected. Open Settings › Blogger and connect your Google account.");
        var credential = new UserCredential(Flow, UserId, token);
        return new BloggerService(new BaseClientService.Initializer
        {
            HttpClientInitializer = credential,
            ApplicationName = _options.ApplicationName
        });
    }

    public void Dispose() => _flow?.Dispose();
}
