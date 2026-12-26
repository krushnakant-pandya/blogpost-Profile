using BloggerSync.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace BloggerSync.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    /// <summary>Changes to these properties alone are sync bookkeeping and must not bump UpdatedAt.</summary>
    private static readonly HashSet<string> SyncOnlyProperties =
    [
        nameof(Page.BloggerPageId), nameof(Post.BloggerPostId),
        nameof(Page.BloggerUrl), nameof(Page.LastSyncedAt), nameof(Page.SyncError)
    ];

    public DbSet<Category> Categories => Set<Category>();
    public DbSet<SubCategory> SubCategories => Set<SubCategory>();
    public DbSet<Topic> Topics => Set<Topic>();
    public DbSet<Page> Pages => Set<Page>();
    public DbSet<Post> Posts => Set<Post>();
    public DbSet<BloggerToken> BloggerTokens => Set<BloggerToken>();
    public DbSet<SyncLog> SyncLogs => Set<SyncLog>();

    /// <summary>All DateTimes are stored as UTC; read them back as Kind=Utc so JSON carries "Z".</summary>
    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
        configurationBuilder.Properties<DateTime?>().HaveConversion<UtcNullableDateTimeConverter>();
    }

    private sealed class UtcDateTimeConverter() : ValueConverter<DateTime, DateTime>(
        v => v.Kind == DateTimeKind.Utc ? v : v.ToUniversalTime(),
        v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    private sealed class UtcNullableDateTimeConverter() : ValueConverter<DateTime?, DateTime?>(
        v => v == null ? v : (v.Value.Kind == DateTimeKind.Utc ? v : v.Value.ToUniversalTime()),
        v => v == null ? v : DateTime.SpecifyKind(v.Value, DateTimeKind.Utc));

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
        Seed.SeedData.Apply(modelBuilder);
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        StampAuditFields();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        StampAuditFields();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    /// <summary>
    /// Sets CreatedAt on insert and UpdatedAt when real content changes.
    /// When a save also records a sync (LastSyncedAt modified), both get the same timestamp
    /// so the item reads as "Synced" rather than "Pending".
    /// </summary>
    private void StampAuditFields()
    {
        var now = DateTime.UtcNow;
        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.State == EntityState.Added)
            {
                if (entry.Entity is IHasCreatedAt c && c.CreatedAt == default) c.CreatedAt = now;
                if (entry.Entity is IHasUpdatedAt u && u.UpdatedAt == default) u.UpdatedAt = now;
                continue;
            }

            if (entry.State != EntityState.Modified || entry.Entity is not IHasUpdatedAt updated) continue;

            var modified = entry.Properties.Where(p => p.IsModified).Select(p => p.Metadata.Name).ToList();
            var contentChanged = modified.Any(n => !SyncOnlyProperties.Contains(n) && n != nameof(IHasUpdatedAt.UpdatedAt));
            if (!contentChanged) continue;

            updated.UpdatedAt = now;
            if (modified.Contains(nameof(Page.LastSyncedAt)) && entry.Entity is IContentItem item && item.LastSyncedAt is not null)
                item.LastSyncedAt = now;
        }
    }
}
