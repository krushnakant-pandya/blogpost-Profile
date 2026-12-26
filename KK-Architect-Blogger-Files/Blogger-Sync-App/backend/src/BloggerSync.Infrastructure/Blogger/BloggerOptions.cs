namespace BloggerSync.Infrastructure.Blogger;

/// <summary>"Blogger" section of appsettings.json. Keep ClientId/ClientSecret in user-secrets.</summary>
public class BloggerOptions
{
    public const string Section = "Blogger";

    public string? ClientId { get; set; }
    public string? ClientSecret { get; set; }
    /// <summary>Numeric blog id (Blogger dashboard URL: blogger.com/blog/posts/&lt;BlogId&gt;).</summary>
    public string? BlogId { get; set; }
    /// <summary>Must exactly match an "Authorized redirect URI" of the OAuth client.</summary>
    public string RedirectUri { get; set; } = "http://localhost:5180/api/blogger-sync/oauth/callback";
    /// <summary>Where the OAuth callback sends the browser afterwards.</summary>
    public string FrontendUrl { get; set; } = "http://localhost:5173";
    public string ApplicationName { get; set; } = "Blogger Sync KB";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(ClientId) && !string.IsNullOrWhiteSpace(ClientSecret);
}
