using BloggerSync.Domain.Enums;

namespace BloggerSync.Application.Dtos;

public record KpiDto(int TotalPages, int TotalPosts, int Published, int Submitted, int Drafts,
    int Synced, int Pending, int Errors, int PostsLast30Days, int PostsPrevious30Days);

public record MonthCountDto(string Month, int Count);

public record CategoryStatusDto(int CategoryId, string Category, int Draft, int Submitted, int Published);

public record DailySyncDto(string Date, int Pushes, int Pulls, int Failures);

public record TagCountDto(string Tag, int Count);

public record ItemRefDto(int Id, string Kind, string Title, string Path, ContentStatus Status, DateTime UpdatedAt,
    string? SyncError);

public record ContentGapDto(int TopicId, string Path);

public record PageViewsDto(long? AllTime, long? Last30Days);

public record DashboardDto(
    KpiDto Kpis,
    IReadOnlyList<MonthCountDto> PostsPerMonth,
    IReadOnlyList<CategoryStatusDto> ContentByCategory,
    IReadOnlyList<DailySyncDto> SyncActivity,
    IReadOnlyList<TagCountDto> TopTags,
    IReadOnlyList<ItemRefDto> AwaitingReview,
    IReadOnlyList<ItemRefDto> SyncErrors,
    IReadOnlyList<ItemRefDto> RecentlyEdited,
    IReadOnlyList<ItemRefDto> Uncategorized,
    IReadOnlyList<ContentGapDto> ContentGaps,
    PageViewsDto? PageViews);
