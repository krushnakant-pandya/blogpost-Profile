using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace BloggerSync.Api.Controllers;

[ApiController]
[Route("api/categories")]
[Tags("Taxonomy")]
public class CategoriesController(ITaxonomyService taxonomy) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<CategoryDto>> List([FromQuery] bool includeInactive = true, CancellationToken ct = default) =>
        taxonomy.GetCategoriesAsync(includeInactive, ct);

    [HttpGet("{id:int}")]
    public Task<CategoryDto> Get(int id, CancellationToken ct) => taxonomy.GetCategoryAsync(id, ct);

    /// <summary>Cascading list: the SubCategories of a Category.</summary>
    [HttpGet("{id:int}/subcategories")]
    public async Task<IReadOnlyList<SubCategoryDto>> SubCategories(int id, [FromQuery] bool includeInactive = true, CancellationToken ct = default)
    {
        await taxonomy.GetCategoryAsync(id, ct);
        return await taxonomy.GetSubCategoriesAsync(id, includeInactive, ct);
    }

    [HttpPost]
    public async Task<ActionResult<CategoryDto>> Create(CategoryUpsertDto dto, CancellationToken ct)
    {
        var created = await taxonomy.CreateCategoryAsync(dto, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    public Task<TaxonomyChangeResult<CategoryDto>> Update(int id, CategoryUpsertDto dto, CancellationToken ct) =>
        taxonomy.UpdateCategoryAsync(id, dto, ct);

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await taxonomy.DeleteCategoryAsync(id, ct);
        return NoContent();
    }

    [HttpPut("reorder")]
    public async Task<IActionResult> Reorder(ReorderDto dto, CancellationToken ct)
    {
        await taxonomy.ReorderCategoriesAsync(dto.Ids, ct);
        return NoContent();
    }
}

[ApiController]
[Route("api/subcategories")]
[Tags("Taxonomy")]
public class SubCategoriesController(ITaxonomyService taxonomy) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<SubCategoryDto>> List([FromQuery] int? categoryId, [FromQuery] bool includeInactive = true, CancellationToken ct = default) =>
        taxonomy.GetSubCategoriesAsync(categoryId, includeInactive, ct);

    [HttpGet("{id:int}")]
    public Task<SubCategoryDto> Get(int id, CancellationToken ct) => taxonomy.GetSubCategoryAsync(id, ct);

    /// <summary>Cascading list: the Topics of a SubCategory.</summary>
    [HttpGet("{id:int}/topics")]
    public async Task<IReadOnlyList<TopicDto>> Topics(int id, [FromQuery] bool includeInactive = true, CancellationToken ct = default)
    {
        await taxonomy.GetSubCategoryAsync(id, ct);
        return await taxonomy.GetTopicsAsync(id, includeInactive, ct);
    }

    [HttpPost]
    public async Task<ActionResult<SubCategoryDto>> Create(SubCategoryUpsertDto dto, CancellationToken ct)
    {
        var created = await taxonomy.CreateSubCategoryAsync(dto, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    public Task<TaxonomyChangeResult<SubCategoryDto>> Update(int id, SubCategoryUpsertDto dto, CancellationToken ct) =>
        taxonomy.UpdateSubCategoryAsync(id, dto, ct);

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await taxonomy.DeleteSubCategoryAsync(id, ct);
        return NoContent();
    }

    [HttpPut("reorder")]
    public async Task<IActionResult> Reorder(ReorderDto dto, CancellationToken ct)
    {
        await taxonomy.ReorderSubCategoriesAsync(dto.Ids, ct);
        return NoContent();
    }
}

[ApiController]
[Route("api/topics")]
[Tags("Taxonomy")]
public class TopicsController(ITaxonomyService taxonomy) : ControllerBase
{
    [HttpGet]
    public Task<IReadOnlyList<TopicDto>> List([FromQuery] int? subCategoryId, [FromQuery] bool includeInactive = true, CancellationToken ct = default) =>
        taxonomy.GetTopicsAsync(subCategoryId, includeInactive, ct);

    [HttpGet("{id:int}")]
    public Task<TopicDto> Get(int id, CancellationToken ct) => taxonomy.GetTopicAsync(id, ct);

    [HttpPost]
    public async Task<ActionResult<TopicDto>> Create(TopicUpsertDto dto, CancellationToken ct)
    {
        var created = await taxonomy.CreateTopicAsync(dto, ct);
        return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
    }

    [HttpPut("{id:int}")]
    public Task<TaxonomyChangeResult<TopicDto>> Update(int id, TopicUpsertDto dto, CancellationToken ct) =>
        taxonomy.UpdateTopicAsync(id, dto, ct);

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id, CancellationToken ct)
    {
        await taxonomy.DeleteTopicAsync(id, ct);
        return NoContent();
    }

    [HttpPut("reorder")]
    public async Task<IActionResult> Reorder(ReorderDto dto, CancellationToken ct)
    {
        await taxonomy.ReorderTopicsAsync(dto.Ids, ct);
        return NoContent();
    }
}

[ApiController]
[Route("api/hierarchy")]
[Tags("Hierarchy")]
public class HierarchyController(IHierarchyService hierarchy) : ControllerBase
{
    /// <summary>Category → SubCategory → Topic tree with Page/Post counts; includeItems adds Pages and Posts as leaves.</summary>
    [HttpGet("tree")]
    public Task<IReadOnlyList<CategoryNodeDto>> Tree([FromQuery] bool includeItems = false, [FromQuery] bool includeInactive = true,
        CancellationToken ct = default) => hierarchy.GetTreeAsync(includeItems, includeInactive, ct);

    /// <summary>Moves a SubCategory to another Category or a Topic to another SubCategory.</summary>
    [HttpPost("move")]
    public Task<MoveResultDto> Move(MoveNodeDto dto, CancellationToken ct) => hierarchy.MoveNodeAsync(dto, ct);
}

[ApiController]
[Route("api/dashboard")]
[Tags("Dashboard")]
public class DashboardController(IDashboardService dashboard) : ControllerBase
{
    [HttpGet]
    public Task<DashboardDto> Get(CancellationToken ct) => dashboard.GetAsync(ct);
}
