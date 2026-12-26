using BloggerSync.Domain.Enums;

namespace BloggerSync.Domain.Entities;

public class SyncLog
{
    public long Id { get; set; }
    public DateTime StartedAt { get; set; }
    public SyncDirection Direction { get; set; }
    /// <summary>"Page", "Post" or "Batch".</summary>
    public string EntityType { get; set; } = string.Empty;
    public int? EntityId { get; set; }
    public SyncResult Result { get; set; }
    public string? Message { get; set; }
}
