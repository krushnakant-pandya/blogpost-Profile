using BloggerSync.Domain.Enums;

namespace BloggerSync.Domain.Entities;

/// <summary>Dynamic article / update. Maps to a Blogger Post with labels.</summary>
public class Post : IContentItem
{
    public int Id { get; set; }
    public int TopicId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string ContentHtml { get; set; } = string.Empty;
    public string? Excerpt { get; set; }
    /// <summary>Comma-separated tags.</summary>
    public string? Tags { get; set; }
    public ContentStatus Status { get; set; } = ContentStatus.Draft;
    public DateTime? PublishedAt { get; set; }
    public string? BloggerPostId { get; set; }
    public string? BloggerUrl { get; set; }
    public DateTime? LastSyncedAt { get; set; }
    /// <summary>Last push/pull error; null when the last sync succeeded.</summary>
    public string? SyncError { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Topic Topic { get; set; } = null!;

    string? IContentItem.BloggerId { get => BloggerPostId; set => BloggerPostId = value; }

    public IReadOnlyList<string> TagList =>
        string.IsNullOrWhiteSpace(Tags)
            ? Array.Empty<string>()
            : Tags.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}
