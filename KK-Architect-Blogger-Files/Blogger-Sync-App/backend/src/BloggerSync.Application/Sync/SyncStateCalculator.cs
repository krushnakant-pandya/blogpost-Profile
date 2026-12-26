using BloggerSync.Domain.Entities;
using BloggerSync.Domain.Enums;

namespace BloggerSync.Application.Sync;

public static class SyncStateCalculator
{
    /// <summary>
    /// Error: last sync failed. NotSynced: never on Blogger and not published.
    /// Pending: published but not on Blogger yet, or edited since the last sync. Synced: otherwise.
    /// </summary>
    public static SyncState Calculate(IContentItem item) =>
        Calculate(item.BloggerId, item.Status, item.LastSyncedAt, item.UpdatedAt, item.SyncError);

    public static SyncState Calculate(string? bloggerId, ContentStatus status, DateTime? lastSyncedAt, DateTime updatedAt, string? syncError)
    {
        if (!string.IsNullOrEmpty(syncError)) return SyncState.Error;
        if (string.IsNullOrEmpty(bloggerId))
            return status == ContentStatus.Published ? SyncState.Pending : SyncState.NotSynced;
        if (lastSyncedAt is null || updatedAt > lastSyncedAt.Value.AddSeconds(1)) return SyncState.Pending;
        return SyncState.Synced;
    }
}
