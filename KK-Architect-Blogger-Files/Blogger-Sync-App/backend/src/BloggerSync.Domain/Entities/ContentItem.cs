using BloggerSync.Domain.Enums;

namespace BloggerSync.Domain.Entities;

/// <summary>Members shared by Page and Post (each still maps to its own table).</summary>
public interface IContentItem : IHasCreatedAt, IHasUpdatedAt
{
    int Id { get; }
    int TopicId { get; set; }
    Topic Topic { get; set; }
    string Title { get; set; }
    string Slug { get; set; }
    string ContentHtml { get; set; }
    ContentStatus Status { get; set; }
    string? BloggerId { get; set; }
    string? BloggerUrl { get; set; }
    DateTime? LastSyncedAt { get; set; }
    string? SyncError { get; set; }
}
