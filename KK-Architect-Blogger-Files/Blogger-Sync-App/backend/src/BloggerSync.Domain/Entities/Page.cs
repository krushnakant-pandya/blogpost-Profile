using BloggerSync.Domain.Enums;

namespace BloggerSync.Domain.Entities;

/// <summary>Static, evergreen documentation. Maps to a Blogger Page.</summary>
public class Page : IContentItem
{
    public int Id { get; set; }
    public int TopicId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string ContentHtml { get; set; } = string.Empty;
    public string? Summary { get; set; }
    public int DisplayOrder { get; set; }
    public ContentStatus Status { get; set; } = ContentStatus.Draft;
    public string? BloggerPageId { get; set; }
    public string? BloggerUrl { get; set; }
    public DateTime? LastSyncedAt { get; set; }
    /// <summary>Last push/pull error; null when the last sync succeeded.</summary>
    public string? SyncError { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public Topic Topic { get; set; } = null!;

    string? IContentItem.BloggerId { get => BloggerPageId; set => BloggerPageId = value; }
}
