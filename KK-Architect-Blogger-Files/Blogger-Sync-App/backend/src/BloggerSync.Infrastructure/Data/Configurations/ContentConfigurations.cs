using BloggerSync.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace BloggerSync.Infrastructure.Data.Configurations;

public class PageConfiguration : IEntityTypeConfiguration<Page>
{
    public void Configure(EntityTypeBuilder<Page> b)
    {
        b.ToTable("Pages");
        b.Property(x => x.Title).HasMaxLength(250).IsRequired();
        b.Property(x => x.Slug).HasMaxLength(120).IsRequired();
        b.Property(x => x.ContentHtml).IsRequired();
        b.Property(x => x.Summary).HasMaxLength(1000);
        b.Property(x => x.BloggerPageId).HasMaxLength(64);
        b.Property(x => x.BloggerUrl).HasMaxLength(500);
        b.Property(x => x.SyncError).HasMaxLength(2000);
        b.Property(x => x.Status).HasConversion<int>();
        b.HasIndex(x => x.Slug).IsUnique();
        b.HasIndex(x => x.Status);
        b.HasIndex(x => x.BloggerPageId).IsUnique().HasFilter("[BloggerPageId] IS NOT NULL");
        b.HasOne(x => x.Topic).WithMany(t => t.Pages)
            .HasForeignKey(x => x.TopicId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class PostConfiguration : IEntityTypeConfiguration<Post>
{
    public void Configure(EntityTypeBuilder<Post> b)
    {
        b.ToTable("Posts");
        b.Ignore(x => x.TagList);
        b.Property(x => x.Title).HasMaxLength(250).IsRequired();
        b.Property(x => x.Slug).HasMaxLength(120).IsRequired();
        b.Property(x => x.ContentHtml).IsRequired();
        b.Property(x => x.Excerpt).HasMaxLength(1000);
        b.Property(x => x.Tags).HasMaxLength(500);
        b.Property(x => x.BloggerPostId).HasMaxLength(64);
        b.Property(x => x.BloggerUrl).HasMaxLength(500);
        b.Property(x => x.SyncError).HasMaxLength(2000);
        b.Property(x => x.Status).HasConversion<int>();
        b.HasIndex(x => x.Slug).IsUnique();
        b.HasIndex(x => x.Status);
        b.HasIndex(x => x.PublishedAt);
        b.HasIndex(x => x.BloggerPostId).IsUnique().HasFilter("[BloggerPostId] IS NOT NULL");
        b.HasOne(x => x.Topic).WithMany(t => t.Posts)
            .HasForeignKey(x => x.TopicId).OnDelete(DeleteBehavior.Restrict);
    }
}

public class BloggerTokenConfiguration : IEntityTypeConfiguration<BloggerToken>
{
    public void Configure(EntityTypeBuilder<BloggerToken> b)
    {
        b.ToTable("BloggerTokens");
        b.HasKey(x => x.Key);
        b.Property(x => x.Key).HasMaxLength(200);
        b.Property(x => x.Value).IsRequired();
    }
}

public class SyncLogConfiguration : IEntityTypeConfiguration<SyncLog>
{
    public void Configure(EntityTypeBuilder<SyncLog> b)
    {
        b.ToTable("SyncLogs");
        b.Property(x => x.EntityType).HasMaxLength(20).IsRequired();
        b.Property(x => x.Message).HasMaxLength(2000);
        b.Property(x => x.Direction).HasConversion<int>();
        b.Property(x => x.Result).HasConversion<int>();
        b.HasIndex(x => x.StartedAt);
    }
}
