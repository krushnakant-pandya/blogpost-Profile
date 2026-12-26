using System.ComponentModel.DataAnnotations;
using BloggerSync.Domain.Enums;

namespace BloggerSync.Application.Dtos;

public record HierarchyPathDto(int CategoryId, string CategoryName, int SubCategoryId, string SubCategoryName,
    int TopicId, string TopicName)
{
    public string Display => $"{CategoryName} › {SubCategoryName} › {TopicName}";
}

public record PageListItemDto(int Id, string Title, string Slug, string? Summary, HierarchyPathDto Path,
    ContentStatus Status, SyncState SyncState, string? BloggerUrl, DateTime? LastSyncedAt, string? SyncError,
    int DisplayOrder, DateTime UpdatedAt, string? BloggerId);

public record PageDto(int Id, int TopicId, string Title, string Slug, string ContentHtml, string? Summary,
    int DisplayOrder, ContentStatus Status, SyncState SyncState, string? BloggerPageId, string? BloggerUrl,
    DateTime? LastSyncedAt, string? SyncError, DateTime CreatedAt, DateTime UpdatedAt, HierarchyPathDto Path,
    IReadOnlyList<string> AllowedActions);

public record PostListItemDto(int Id, string Title, string Slug, string? Excerpt, IReadOnlyList<string> Tags,
    HierarchyPathDto Path, ContentStatus Status, SyncState SyncState, DateTime? PublishedAt, string? BloggerUrl,
    DateTime? LastSyncedAt, string? SyncError, DateTime UpdatedAt, string? BloggerId);

public record PostDto(int Id, int TopicId, string Title, string Slug, string ContentHtml, string? Excerpt,
    IReadOnlyList<string> Tags, ContentStatus Status, SyncState SyncState, DateTime? PublishedAt,
    string? BloggerPostId, string? BloggerUrl, DateTime? LastSyncedAt, string? SyncError,
    DateTime CreatedAt, DateTime UpdatedAt, HierarchyPathDto Path, IReadOnlyList<string> Labels,
    IReadOnlyList<string> AllowedActions);

public class PageUpsertDto
{
    [Range(1, int.MaxValue)] public int TopicId { get; set; }
    [Required, MaxLength(250)] public string Title { get; set; } = string.Empty;
    [MaxLength(120)] public string? Slug { get; set; }
    public string ContentHtml { get; set; } = string.Empty;
    [MaxLength(1000)] public string? Summary { get; set; }
    public int? DisplayOrder { get; set; }
}

public class PostUpsertDto
{
    [Range(1, int.MaxValue)] public int TopicId { get; set; }
    [Required, MaxLength(250)] public string Title { get; set; } = string.Empty;
    [MaxLength(120)] public string? Slug { get; set; }
    public string ContentHtml { get; set; } = string.Empty;
    [MaxLength(1000)] public string? Excerpt { get; set; }
    public List<string> Tags { get; set; } = [];
}

public class ContentQuery
{
    public ContentStatus? Status { get; set; }
    public int? CategoryId { get; set; }
    public int? SubCategoryId { get; set; }
    public int? TopicId { get; set; }
    public string? Search { get; set; }
}

public class PostQuery : ContentQuery
{
    public string? Tag { get; set; }
    [Range(1, int.MaxValue)] public int Page { get; set; } = 1;
    [Range(1, 100)] public int PageSize { get; set; } = 20;
}
