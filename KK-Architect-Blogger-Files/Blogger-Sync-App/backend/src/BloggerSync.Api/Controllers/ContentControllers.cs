using BloggerSync.Application.Common;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using BloggerSync.Application.Workflow;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace BloggerSync.Api.Controllers;

/// <summary>Static, evergreen documentation pages.</summary>
[ApiController]
[Route("api/pages")]
[Tags("Pages")]
public class PagesController(IPageService pages) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<PageListItemDto>> List([FromQuery] ContentQuery query, CancellationToken ct) => pages.ListAsync(query, ct);

    [HttpGet("{id:int}")]
    public Task<PageDto> Get(int id, CancellationToken ct) => pages.GetAsync(id, ct);

    /// <summary>Creates a Draft page.</summary>
    [HttpPost]
    public async Task<ActionResult<PageDto>> Create(PageUpsertDto dto, CancellationToken ct)
    {
        var created = await pages.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    /// <summary>Saves content; a Published page is pushed to Blogger again.</summary>
    [HttpPut("{id:int}")]
    public Task<PageDto> Update(int id, PageUpsertDto dto, CancellationToken ct) => pages.UpdateAsync(id, dto, ct);

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, [FromQuery] bool deleteOnBlogger = false, CancellationToken ct = default)
    {
        await pages.DeleteAsync(id, deleteOnBlogger, ct);
        return NoContent();
    }

    [HttpPut("reorder")]
    public async Task<IActionResult> Reorder(ReorderDto dto, CancellationToken ct)
    {
        await pages.ReorderAsync(dto.Ids, ct);
        return NoContent();
    }

    /// <summary>Moves pages to another Topic (synced pages become Pending).</summary>
    [HttpPost("move")]
    public Task<MoveResultDto> Move(MoveContentDto dto, CancellationToken ct) => pages.MoveAsync(dto, ct);

    [HttpPost("{id:int}/save-draft")]
    public Task<PageDto> SaveDraft(int id, [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] PageUpsertDto? dto, CancellationToken ct) =>
        pages.TransitionAsync(id, WorkflowAction.SaveDraft, dto, ct);

    [HttpPost("{id:int}/submit")]
    public Task<PageDto> Submit(int id, [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] PageUpsertDto? dto, CancellationToken ct) =>
        pages.TransitionAsync(id, WorkflowAction.Submit, dto, ct);

    /// <summary>Publishes and pushes to Blogger. A failed push leaves the page Published with SyncError set.</summary>
    [HttpPost("{id:int}/publish")]
    public Task<PageDto> Publish(int id, [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] PageUpsertDto? dto, CancellationToken ct) =>
        pages.TransitionAsync(id, WorkflowAction.Publish, dto, ct);

    [HttpPost("{id:int}/revert-to-draft")]
    public Task<PageDto> RevertToDraft(int id, CancellationToken ct) =>
        pages.TransitionAsync(id, WorkflowAction.RevertToDraft, null, ct);

    /// <summary>Manual "Sync to Blogger": pushes the page in its current status.</summary>
    [HttpPost("sync/{id:int}")]
    public Task<PageDto> Sync(int id, CancellationToken ct) => pages.SyncAsync(id, ct);
}

/// <summary>Dynamic articles and updates.</summary>
[ApiController]
[Route("api/posts")]
[Tags("Posts")]
public class PostsController(IPostService posts) : ControllerBase
{
    [HttpGet]
    public Task<PagedResult<PostListItemDto>> List([FromQuery] PostQuery query, CancellationToken ct) => posts.ListAsync(query, ct);

    /// <summary>All tags used by posts.</summary>
    [HttpGet("tags")]
    public Task<IReadOnlyList<string>> Tags(CancellationToken ct) => posts.GetTagsAsync(ct);

    [HttpGet("{id:int}")]
    public Task<PostDto> Get(int id, CancellationToken ct) => posts.GetAsync(id, ct);

    [HttpPost]
    public async Task<ActionResult<PostDto>> Create(PostUpsertDto dto, CancellationToken ct)
    {
        var created = await posts.CreateAsync(dto, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    public Task<PostDto> Update(int id, PostUpsertDto dto, CancellationToken ct) => posts.UpdateAsync(id, dto, ct);

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, [FromQuery] bool deleteOnBlogger = false, CancellationToken ct = default)
    {
        await posts.DeleteAsync(id, deleteOnBlogger, ct);
        return NoContent();
    }

    [HttpPost("move")]
    public Task<MoveResultDto> Move(MoveContentDto dto, CancellationToken ct) => posts.MoveAsync(dto, ct);

    [HttpPost("{id:int}/save-draft")]
    public Task<PostDto> SaveDraft(int id, [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] PostUpsertDto? dto, CancellationToken ct) =>
        posts.TransitionAsync(id, WorkflowAction.SaveDraft, dto, ct);

    [HttpPost("{id:int}/submit")]
    public Task<PostDto> Submit(int id, [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] PostUpsertDto? dto, CancellationToken ct) =>
        posts.TransitionAsync(id, WorkflowAction.Submit, dto, ct);

    [HttpPost("{id:int}/publish")]
    public Task<PostDto> Publish(int id, [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] PostUpsertDto? dto, CancellationToken ct) =>
        posts.TransitionAsync(id, WorkflowAction.Publish, dto, ct);

    [HttpPost("{id:int}/revert-to-draft")]
    public Task<PostDto> RevertToDraft(int id, CancellationToken ct) =>
        posts.TransitionAsync(id, WorkflowAction.RevertToDraft, null, ct);

    [HttpPost("sync/{id:int}")]
    public Task<PostDto> Sync(int id, CancellationToken ct) => posts.SyncAsync(id, ct);
}
