using BloggerSync.Domain.Enums;

namespace BloggerSync.Application.Dtos;

public record BloggerStatusDto(
    bool Configured, bool Connected, string? BlogId, bool BlogIdVerified, string? BlogName, string? BlogUrl,
    string? Error, DateTime? LastSyncAt, int PendingCount, int ErrorCount);

public record ConnectUrlDto(string Url);

public class SyncSummaryDto
{
    public int Created { get; set; }
    public int Updated { get; set; }
    public int Pushed { get; set; }
    public int Unchanged { get; set; }
    public int Conflicts { get; set; }
    public int Failed { get; set; }
    public List<string> Messages { get; set; } = [];
}

/// <summary>One row of the local vs Blogger comparison. Kind is "post" or "page".</summary>
public record SyncCompareItemDto(string Kind, int? LocalId, string? BloggerId, string Title, string? Path,
    ContentStatus? LocalStatus, bool? BlogIsDraft, DateTime? LocalUpdatedAt, DateTime? BlogUpdatedAt,
    DateTime? LastSyncedAt, string? BloggerUrl, CompareState State, string Detail);

public record CompareCountsDto(int Synced, int Local, int BlogOnly, int BlogChanged, int Conflict);

public record SyncCompareDto(DateTime CheckedAt, CompareCountsDto Counts, IReadOnlyList<SyncCompareItemDto> Items);

/// <summary>Result of pulling one item from Blogger. Result is "Created" or "Updated".</summary>
public record PullItemResultDto(string Kind, int LocalId, string Result);

public record SyncLogDto(long Id, DateTime StartedAt, SyncDirection Direction, string EntityType, int? EntityId,
    SyncResult Result, string? Message);
