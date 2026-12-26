namespace BloggerSync.Domain.Entities;

/// <summary>Key/value store for Google OAuth tokens. Value is encrypted with Data Protection.</summary>
public class BloggerToken
{
    public string Key { get; set; } = string.Empty;
    public string Value { get; set; } = string.Empty;
    public DateTime UpdatedAt { get; set; }
}
