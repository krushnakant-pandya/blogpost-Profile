using BloggerSync.Application.Common;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Workflow;

namespace BloggerSync.Application.Interfaces;

public interface ITaxonomyService
{
    Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(bool includeInactive, CancellationToken ct);
    Task<CategoryDto> GetCategoryAsync(int id, CancellationToken ct);
    Task<CategoryDto> CreateCategoryAsync(CategoryUpsertDto dto, CancellationToken ct);
    Task<TaxonomyChangeResult<CategoryDto>> UpdateCategoryAsync(int id, CategoryUpsertDto dto, CancellationToken ct);
    Task DeleteCategoryAsync(int id, CancellationToken ct);
    Task ReorderCategoriesAsync(IReadOnlyList<int> ids, CancellationToken ct);

    Task<IReadOnlyList<SubCategoryDto>> GetSubCategoriesAsync(int? categoryId, bool includeInactive, CancellationToken ct);
    Task<SubCategoryDto> GetSubCategoryAsync(int id, CancellationToken ct);
    Task<SubCategoryDto> CreateSubCategoryAsync(SubCategoryUpsertDto dto, CancellationToken ct);
    Task<TaxonomyChangeResult<SubCategoryDto>> UpdateSubCategoryAsync(int id, SubCategoryUpsertDto dto, CancellationToken ct);
    Task DeleteSubCategoryAsync(int id, CancellationToken ct);
    Task ReorderSubCategoriesAsync(IReadOnlyList<int> ids, CancellationToken ct);

    Task<IReadOnlyList<TopicDto>> GetTopicsAsync(int? subCategoryId, bool includeInactive, CancellationToken ct);
    Task<TopicDto> GetTopicAsync(int id, CancellationToken ct);
    Task<TopicDto> CreateTopicAsync(TopicUpsertDto dto, CancellationToken ct);
    Task<TaxonomyChangeResult<TopicDto>> UpdateTopicAsync(int id, TopicUpsertDto dto, CancellationToken ct);
    Task DeleteTopicAsync(int id, CancellationToken ct);
    Task ReorderTopicsAsync(IReadOnlyList<int> ids, CancellationToken ct);
}

public interface IHierarchyService
{
    Task<IReadOnlyList<CategoryNodeDto>> GetTreeAsync(bool includeItems, bool includeInactive, CancellationToken ct);
    Task<MoveResultDto> MoveNodeAsync(MoveNodeDto dto, CancellationToken ct);
}

public interface IPageService
{
    Task<IReadOnlyList<PageListItemDto>> ListAsync(ContentQuery query, CancellationToken ct);
    Task<PageDto> GetAsync(int id, CancellationToken ct);
    Task<PageDto> CreateAsync(PageUpsertDto dto, CancellationToken ct);
    /// <summary>Saves content. A Published page is re-pushed to Blogger (Blogger's "Update").</summary>
    Task<PageDto> UpdateAsync(int id, PageUpsertDto dto, CancellationToken ct);
    /// <summary>Deletes locally; with <paramref name="deleteOnBlogger"/> also deletes the Blogger copy.</summary>
    Task DeleteAsync(int id, bool deleteOnBlogger, CancellationToken ct);
    Task ReorderAsync(IReadOnlyList<int> ids, CancellationToken ct);
    /// <summary>Applies a workflow action, optionally saving <paramref name="dto"/> first.</summary>
    Task<PageDto> TransitionAsync(int id, WorkflowAction action, PageUpsertDto? dto, CancellationToken ct);
    Task<PageDto> SyncAsync(int id, CancellationToken ct);
    Task<MoveResultDto> MoveAsync(MoveContentDto dto, CancellationToken ct);
}

public interface IPostService
{
    Task<PagedResult<PostListItemDto>> ListAsync(PostQuery query, CancellationToken ct);
    Task<IReadOnlyList<string>> GetTagsAsync(CancellationToken ct);
    Task<PostDto> GetAsync(int id, CancellationToken ct);
    Task<PostDto> CreateAsync(PostUpsertDto dto, CancellationToken ct);
    Task<PostDto> UpdateAsync(int id, PostUpsertDto dto, CancellationToken ct);
    /// <summary>Deletes locally; with <paramref name="deleteOnBlogger"/> also deletes the Blogger copy.</summary>
    Task DeleteAsync(int id, bool deleteOnBlogger, CancellationToken ct);
    Task<PostDto> TransitionAsync(int id, WorkflowAction action, PostUpsertDto? dto, CancellationToken ct);
    Task<PostDto> SyncAsync(int id, CancellationToken ct);
    Task<MoveResultDto> MoveAsync(MoveContentDto dto, CancellationToken ct);
}

public interface IBloggerSyncService
{
    /// <summary>Pushes one page in its current status (Published = live, otherwise Blogger draft). Never throws for API errors: they go to SyncError.</summary>
    Task<bool> PushPageAsync(int pageId, CancellationToken ct);
    Task<bool> PushPostAsync(int postId, CancellationToken ct);
    /// <summary>Reverts the Blogger copy to draft (no-op when never synced).</summary>
    Task<bool> RevertPageAsync(int pageId, CancellationToken ct);
    Task<bool> RevertPostAsync(int postId, CancellationToken ct);
    /// <summary>Deletes the Blogger copy; throws when Blogger is not connected.</summary>
    Task DeleteRemotePageAsync(string bloggerPageId, CancellationToken ct);
    Task DeleteRemotePostAsync(string bloggerPostId, CancellationToken ct);
    Task<SyncSummaryDto> PullAllAsync(CancellationToken ct);
    /// <summary>Reads Blogger and classifies every post and page: Synced, Local, Blog only, Blog changed or Conflict.</summary>
    Task<SyncCompareDto> CompareAsync(CancellationToken ct);
    /// <summary>Manual pull of one Blogger post: imports it, or overwrites the local copy (local edits are replaced).</summary>
    Task<PullItemResultDto> PullPostAsync(string bloggerPostId, CancellationToken ct);
    Task<PullItemResultDto> PullPageAsync(string bloggerPageId, CancellationToken ct);
    Task<SyncSummaryDto> PushAllAsync(CancellationToken ct);
    Task<IReadOnlyList<SyncLogDto>> GetLogAsync(int take, CancellationToken ct);
}

public interface IBloggerAuthService
{
    bool IsConfigured { get; }
    Task<bool> IsConnectedAsync(CancellationToken ct);
    string GetConnectUrl(string state);
    Task ExchangeCodeAsync(string code, CancellationToken ct);
    Task DisconnectAsync(CancellationToken ct);
}

public interface IBloggerStatusService
{
    Task<BloggerStatusDto> GetStatusAsync(CancellationToken ct);
}

public interface IDashboardService
{
    Task<DashboardDto> GetAsync(CancellationToken ct);
}
