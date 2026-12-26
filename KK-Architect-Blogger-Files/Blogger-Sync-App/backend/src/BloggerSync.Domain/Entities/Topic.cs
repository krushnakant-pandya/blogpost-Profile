namespace BloggerSync.Domain.Entities;

public class Topic : IHasCreatedAt
{
    public int Id { get; set; }
    public int SubCategoryId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DisplayOrder { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; }

    public SubCategory SubCategory { get; set; } = null!;
    public ICollection<Page> Pages { get; set; } = new List<Page>();
    public ICollection<Post> Posts { get; set; } = new List<Post>();
}
