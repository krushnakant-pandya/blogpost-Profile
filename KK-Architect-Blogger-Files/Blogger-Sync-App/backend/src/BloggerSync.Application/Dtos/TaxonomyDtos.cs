using System.ComponentModel.DataAnnotations;

namespace BloggerSync.Application.Dtos;

public record CategoryDto(int Id, string Name, string Slug, string? Description, int DisplayOrder, bool IsActive,
    DateTime CreatedAt, int SubCategoryCount);

public record SubCategoryDto(int Id, int CategoryId, string CategoryName, string Name, string Slug, string? Description,
    int DisplayOrder, bool IsActive, DateTime CreatedAt, int TopicCount);

public record TopicDto(int Id, int SubCategoryId, string SubCategoryName, int CategoryId, string CategoryName,
    string Name, string Slug, string? Description, int DisplayOrder, bool IsActive, DateTime CreatedAt,
    int PageCount, int PostCount);

public class CategoryUpsertDto
{
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [MaxLength(120)] public string? Slug { get; set; }
    [MaxLength(1000)] public string? Description { get; set; }
    public int? DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class SubCategoryUpsertDto
{
    [Range(1, int.MaxValue)] public int CategoryId { get; set; }
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [MaxLength(120)] public string? Slug { get; set; }
    [MaxLength(1000)] public string? Description { get; set; }
    public int? DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

public class TopicUpsertDto
{
    [Range(1, int.MaxValue)] public int SubCategoryId { get; set; }
    [Required, MaxLength(100)] public string Name { get; set; } = string.Empty;
    [MaxLength(120)] public string? Slug { get; set; }
    [MaxLength(1000)] public string? Description { get; set; }
    public int? DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
}

/// <summary>Ids in their new order; DisplayOrder becomes 1..n.</summary>
public class ReorderDto
{
    [Required, MinLength(1)] public List<int> Ids { get; set; } = [];
}

/// <summary>Result of a taxonomy change: the item, plus how many synced items now need a re-push.</summary>
public record TaxonomyChangeResult<T>(T Item, int ResyncNeeded);
