using System.ComponentModel.DataAnnotations;
using BloggerSync.Domain.Enums;

namespace BloggerSync.Application.Dtos;

public record NodeCounts(int Pages, int Posts, int Draft, int Submitted, int Published);

public record TreeItemDto(int Id, string Kind, string Title, ContentStatus Status, SyncState SyncState, int DisplayOrder);

public record TopicNodeDto(int Id, string Name, string Slug, bool IsActive, int DisplayOrder, NodeCounts Counts,
    IReadOnlyList<TreeItemDto>? Items);

public record SubCategoryNodeDto(int Id, string Name, string Slug, bool IsActive, int DisplayOrder, NodeCounts Counts,
    IReadOnlyList<TopicNodeDto> Topics);

public record CategoryNodeDto(int Id, string Name, string Slug, bool IsActive, int DisplayOrder, NodeCounts Counts,
    IReadOnlyList<SubCategoryNodeDto> SubCategories);

/// <summary>Move a SubCategory to another Category, or a Topic to another SubCategory.</summary>
public class MoveNodeDto
{
    /// <summary>"subcategory" or "topic".</summary>
    [Required] public string Kind { get; set; } = string.Empty;
    [Range(1, int.MaxValue)] public int Id { get; set; }
    [Range(1, int.MaxValue)] public int NewParentId { get; set; }
    /// <summary>Optional position among the new siblings (1-based).</summary>
    public int? DisplayOrder { get; set; }
}

public class MoveContentDto
{
    [Required, MinLength(1)] public List<int> Ids { get; set; } = [];
    [Range(1, int.MaxValue)] public int TopicId { get; set; }
}

public record MoveResultDto(int Moved, int ResyncNeeded);
