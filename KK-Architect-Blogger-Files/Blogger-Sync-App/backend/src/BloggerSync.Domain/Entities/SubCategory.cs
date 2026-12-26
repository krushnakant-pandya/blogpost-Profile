namespace BloggerSync.Domain.Entities;

public class SubCategory : IHasCreatedAt
{
    public int Id { get; set; }
    public int CategoryId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }

    public Category Category { get; set; } = null!;
    public ICollection<Topic> Topics { get; set; } = new List<Topic>();
}
