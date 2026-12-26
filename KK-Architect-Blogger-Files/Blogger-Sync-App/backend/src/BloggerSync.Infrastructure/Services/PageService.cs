using BloggerSync.Application.Common;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using BloggerSync.Application.Sync;
using BloggerSync.Application.Workflow;
using BloggerSync.Domain.Entities;
using BloggerSync.Domain.Enums;
using BloggerSync.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Infrastructure.Services;

public class PageService(AppDbContext db, IBloggerSyncService sync) : IPageService
{
    private IQueryable<Page> WithPath() => db.Pages.Include(p => p.Topic).ThenInclude(t => t.SubCategory).ThenInclude(s => s.Category);

    public async Task<IReadOnlyList<PageListItemDto>> ListAsync(ContentQuery q, CancellationToken ct)
    {
        var query = WithPath().AsNoTracking();
        if (q.Status is not null) query = query.Where(p => p.Status == q.Status);
        if (q.TopicId is not null) query = query.Where(p => p.TopicId == q.TopicId);
        if (q.SubCategoryId is not null) query = query.Where(p => p.Topic.SubCategoryId == q.SubCategoryId);
        if (q.CategoryId is not null) query = query.Where(p => p.Topic.SubCategory.CategoryId == q.CategoryId);
        if (!string.IsNullOrWhiteSpace(q.Search))
        {
            var s = q.Search.Trim();
            query = query.Where(p => p.Title.Contains(s) || (p.Summary != null && p.Summary.Contains(s)));
        }

        var list = await query
            .OrderBy(p => p.Topic.SubCategory.Category.DisplayOrder).ThenBy(p => p.Topic.SubCategory.DisplayOrder)
            .ThenBy(p => p.Topic.DisplayOrder).ThenBy(p => p.DisplayOrder).ThenBy(p => p.Title)
            .ToListAsync(ct);
        return list.Select(ToListItem).ToList();
    }

    public async Task<PageDto> GetAsync(int id, CancellationToken ct)
    {
        var page = await WithPath().AsNoTracking().FirstOrDefaultAsync(p => p.Id == id, ct)
                   ?? throw new NotFoundException("Page", id);
        return ToDto(page);
    }

    public async Task<PageDto> CreateAsync(PageUpsertDto dto, CancellationToken ct)
    {
        await EnsureTopicAsync(dto.TopicId, ct);
        var page = new Page { Status = ContentStatus.Draft };
        await ApplyAsync(page, dto, ct);
        db.Pages.Add(page);
        await db.SaveChangesAsync(ct);
        return await GetAsync(page.Id, ct);
    }

    public async Task<PageDto> UpdateAsync(int id, PageUpsertDto dto, CancellationToken ct)
    {
        var page = await db.Pages.FindAsync([id], ct) ?? throw new NotFoundException("Page", id);
        await EnsureTopicAsync(dto.TopicId, ct);
        await ApplyAsync(page, dto, ct);
        await db.SaveChangesAsync(ct);
        if (page.Status == ContentStatus.Published) await sync.PushPageAsync(id, ct);
        return await GetAsync(id, ct);
    }

    public async Task DeleteAsync(int id, bool deleteOnBlogger, CancellationToken ct)
    {
        var page = await db.Pages.FindAsync([id], ct) ?? throw new NotFoundException("Page", id);
        if (deleteOnBlogger && page.BloggerPageId is not null) await sync.DeleteRemotePageAsync(page.BloggerPageId, ct);
        db.Pages.Remove(page);
        await db.SaveChangesAsync(ct);
    }

    public async Task ReorderAsync(IReadOnlyList<int> ids, CancellationToken ct)
    {
        var pages = await db.Pages.Where(p => ids.Contains(p.Id)).ToListAsync(ct);
        if (pages.Count != ids.Distinct().Count()) throw new BadRequestException("One or more page ids were not found.");
        var byId = pages.ToDictionary(p => p.Id);
        for (var i = 0; i < ids.Count; i++) byId[ids[i]].DisplayOrder = i + 1;
        await db.SaveChangesAsync(ct);
    }

    public async Task<PageDto> TransitionAsync(int id, WorkflowAction action, PageUpsertDto? dto, CancellationToken ct)
    {
        var page = await db.Pages.FindAsync([id], ct) ?? throw new NotFoundException("Page", id);
        var next = WorkflowRules.Apply(page.Status, action);
        if (dto is not null)
        {
            await EnsureTopicAsync(dto.TopicId, ct);
            await ApplyAsync(page, dto, ct);
        }
        page.Status = next;
        await db.SaveChangesAsync(ct);

        switch (action)
        {
            case WorkflowAction.Publish or WorkflowAction.Update:
                await sync.PushPageAsync(id, ct);
                break;
            case WorkflowAction.RevertToDraft:
                await sync.RevertPageAsync(id, ct);
                break;
        }
        return await GetAsync(id, ct);
    }

    public async Task<PageDto> SyncAsync(int id, CancellationToken ct)
    {
        if (!await db.Pages.AnyAsync(p => p.Id == id, ct)) throw new NotFoundException("Page", id);
        await sync.PushPageAsync(id, ct);
        return await GetAsync(id, ct);
    }

    public async Task<MoveResultDto> MoveAsync(MoveContentDto dto, CancellationToken ct)
    {
        await EnsureTopicAsync(dto.TopicId, ct);
        var pages = await db.Pages.Where(p => dto.Ids.Contains(p.Id)).ToListAsync(ct);
        var moved = pages.Where(p => p.TopicId != dto.TopicId).ToList();
        var order = await db.Pages.Where(p => p.TopicId == dto.TopicId).MaxAsync(p => (int?)p.DisplayOrder, ct) ?? 0;
        foreach (var p in moved)
        {
            p.TopicId = dto.TopicId;
            p.DisplayOrder = ++order;
        }
        await db.SaveChangesAsync(ct);
        return new MoveResultDto(moved.Count, moved.Count(p => p.BloggerPageId != null));
    }

    private async Task ApplyAsync(Page page, PageUpsertDto dto, CancellationToken ct)
    {
        if (page.Id == 0 || page.TopicId != dto.TopicId)
        {
            if (dto.DisplayOrder is null)
                page.DisplayOrder = (await db.Pages.Where(p => p.TopicId == dto.TopicId && p.Id != page.Id)
                    .MaxAsync(p => (int?)p.DisplayOrder, ct) ?? 0) + 1;
        }
        page.TopicId = dto.TopicId;
        page.Title = dto.Title.Trim();
        page.ContentHtml = HierarchyMarker.Strip(dto.ContentHtml);
        page.Summary = string.IsNullOrWhiteSpace(dto.Summary) ? null : dto.Summary.Trim();
        if (dto.DisplayOrder is not null) page.DisplayOrder = dto.DisplayOrder.Value;

        var wanted = string.IsNullOrWhiteSpace(dto.Slug) ? (page.Id == 0 ? dto.Title : page.Slug) : dto.Slug;
        page.Slug = await SlugHelper.MakeUniqueAsync(SlugHelper.Slugify(wanted),
            s => db.Pages.AnyAsync(p => p.Slug == s && p.Id != page.Id, ct));
    }

    private async Task EnsureTopicAsync(int topicId, CancellationToken ct)
    {
        if (!await db.Topics.AnyAsync(t => t.Id == topicId, ct)) throw new NotFoundException("Topic", topicId);
    }

    private static PageListItemDto ToListItem(Page p) =>
        new(p.Id, p.Title, p.Slug, p.Summary, p.Topic.ToPathDto(), p.Status, SyncStateCalculator.Calculate(p),
            p.BloggerUrl, p.LastSyncedAt, p.SyncError, p.DisplayOrder, p.UpdatedAt, p.BloggerPageId);

    private static PageDto ToDto(Page p) =>
        new(p.Id, p.TopicId, p.Title, p.Slug, p.ContentHtml, p.Summary, p.DisplayOrder, p.Status,
            SyncStateCalculator.Calculate(p), p.BloggerPageId, p.BloggerUrl, p.LastSyncedAt, p.SyncError,
            p.CreatedAt, p.UpdatedAt, p.Topic.ToPathDto(),
            WorkflowRules.AllowedActions(p.Status).Select(WorkflowRules.ToApiName).ToList());
}
