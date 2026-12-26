using BloggerSync.Domain;
using BloggerSync.Domain.Entities;
using BloggerSync.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Infrastructure.Data.Seed;

/// <summary>
/// Initial taxonomy. Category names match the labels used by the Blogger theme's
/// topic chips (/search/label/...), so pushed posts show up under those chips.
/// </summary>
public static class SeedData
{
    private static readonly DateTime Seeded = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    private static readonly (int Id, string Name, string Slug, string Description)[] CategoryRows =
    [
        (1, "Architecture", "architecture", "Solution and enterprise architecture"),
        (2, "Cloud", "cloud", "Cloud platforms and cloud-native design"),
        (3, "AI", "ai", "AI & Machine learning"),
        (4, "Integration", "integration", "Enterprise Integration"),
        (5, "BI", "bi", "Business Intelligence"),
        (6, "DevOps", "devops", "Build, release and operations"),
        (7, "Security", "security", "Application and cloud security"),
        (8, "Management", "management", "Delivery and engineering management"),
        (9, "News", "news", "News and announcements"),
        (KnownIds.UncategorizedCategoryId, "Uncategorized", "uncategorized", "Content pulled from Blogger waiting to be placed"),
    ];

    public static void Apply(ModelBuilder mb)
    {
        mb.Entity<Category>().HasData(CategoryRows.Select(c => new Category
        {
            Id = c.Id, Name = c.Name, Slug = c.Slug, Description = c.Description,
            DisplayOrder = c.Id == KnownIds.UncategorizedCategoryId ? 999 : c.Id,
            IsActive = true, CreatedAt = Seeded
        }));

        // One "General" SubCategory + Topic per Category (same id), and an Uncategorized bucket.
        var subs = CategoryRows.Select(c => new SubCategory
        {
            Id = c.Id, CategoryId = c.Id,
            Name = c.Id == KnownIds.UncategorizedCategoryId ? "Uncategorized" : KnownIds.GeneralName,
            Slug = c.Id == KnownIds.UncategorizedCategoryId ? "uncategorized" : "general",
            DisplayOrder = 0, IsActive = true, CreatedAt = Seeded
        }).ToList();

        // Sub-topics moved under Architecture.
        subs.AddRange(
        [
            new SubCategory { Id = 11, CategoryId = 1, Name = ".NET", Slug = "dotnet", DisplayOrder = 1, IsActive = true, CreatedAt = Seeded },
            new SubCategory { Id = 12, CategoryId = 1, Name = "TypeScript", Slug = "typescript", DisplayOrder = 2, IsActive = true, CreatedAt = Seeded },
            new SubCategory { Id = 13, CategoryId = 1, Name = "JavaScript", Slug = "javascript", DisplayOrder = 3, IsActive = true, CreatedAt = Seeded },
            new SubCategory { Id = 14, CategoryId = 1, Name = "HTML", Slug = "html", DisplayOrder = 4, IsActive = true, CreatedAt = Seeded },
        ]);
        mb.Entity<SubCategory>().HasData(subs);

        mb.Entity<Topic>().HasData(subs.Select(s => new Topic
        {
            Id = s.Id, SubCategoryId = s.Id,
            Name = s.Id == KnownIds.UncategorizedSubCategoryId ? "Uncategorized" : KnownIds.GeneralName,
            Slug = s.Id == KnownIds.UncategorizedSubCategoryId ? "uncategorized" : "general",
            DisplayOrder = 0, IsActive = true, CreatedAt = Seeded
        }));

        mb.Entity<Post>().HasData(
            new Post
            {
                Id = 1, TopicId = 1, Title = "Sample: choosing a modular monolith", Slug = "sample-choosing-a-modular-monolith",
                Excerpt = "A sample draft post created by the seed data. Edit or delete it.",
                ContentHtml = "<h2>Why start modular</h2><p>This is <strong>sample</strong> content created by the seed data.</p><ul><li>Clear module boundaries</li><li>One deployment</li></ul>",
                Tags = "Sample,Design", Status = ContentStatus.Draft, CreatedAt = Seeded, UpdatedAt = Seeded
            },
            new Post
            {
                Id = 2, TopicId = 2, Title = "Sample: landing zone checklist", Slug = "sample-landing-zone-checklist",
                Excerpt = "A sample post waiting for review.",
                ContentHtml = "<p>Sample content for review. Replace it with your own.</p><blockquote>Seed data example.</blockquote>",
                Tags = "Sample", Status = ContentStatus.Submitted, CreatedAt = Seeded, UpdatedAt = Seeded
            });

        mb.Entity<Page>().HasData(new Page
        {
            Id = 1, TopicId = 1, Title = "Sample: architecture principles", Slug = "sample-architecture-principles",
            Summary = "A sample evergreen page created by the seed data.",
            ContentHtml = "<h2>Principles</h2><ol><li>Prefer simple designs</li><li>Make decisions reversible</li></ol>",
            DisplayOrder = 1, Status = ContentStatus.Draft, CreatedAt = Seeded, UpdatedAt = Seeded
        });
    }
}
