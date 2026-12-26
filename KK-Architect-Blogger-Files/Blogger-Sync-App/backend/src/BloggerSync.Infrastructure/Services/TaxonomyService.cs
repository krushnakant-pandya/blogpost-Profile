using BloggerSync.Application.Common;
using BloggerSync.Application.Dtos;
using BloggerSync.Application.Interfaces;
using BloggerSync.Domain;
using BloggerSync.Domain.Entities;
using BloggerSync.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BloggerSync.Infrastructure.Services;

public class TaxonomyService(AppDbContext db) : ITaxonomyService
{
    private static bool IsProtected(int id) => id == KnownIds.UncategorizedCategoryId;

    // ---------- Categories ----------

    public async Task<IReadOnlyList<CategoryDto>> GetCategoriesAsync(bool includeInactive, CancellationToken ct) =>
        await db.Categories.AsNoTracking()
            .Where(c => includeInactive || c.IsActive)
            .OrderBy(c => c.DisplayOrder).ThenBy(c => c.Name)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Slug, c.Description, c.DisplayOrder, c.IsActive, c.CreatedAt,
                c.SubCategories.Count))
            .ToListAsync(ct);

    public async Task<CategoryDto> GetCategoryAsync(int id, CancellationToken ct) =>
        await db.Categories.AsNoTracking().Where(c => c.Id == id)
            .Select(c => new CategoryDto(c.Id, c.Name, c.Slug, c.Description, c.DisplayOrder, c.IsActive, c.CreatedAt,
                c.SubCategories.Count))
            .FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Category", id);

    public async Task<CategoryDto> CreateCategoryAsync(CategoryUpsertDto dto, CancellationToken ct)
    {
        var slug = await UniqueCategorySlugAsync(dto.Slug ?? dto.Name, null, ct);
        var order = dto.DisplayOrder ?? (await db.Categories.Where(c => c.Id != KnownIds.UncategorizedCategoryId)
            .MaxAsync(c => (int?)c.DisplayOrder, ct) ?? 0) + 1;
        var entity = new Category
        {
            Name = dto.Name.Trim(), Slug = slug, Description = dto.Description, DisplayOrder = order, IsActive = dto.IsActive
        };
        db.Categories.Add(entity);
        await db.SaveChangesAsync(ct);
        return await GetCategoryAsync(entity.Id, ct);
    }

    public async Task<TaxonomyChangeResult<CategoryDto>> UpdateCategoryAsync(int id, CategoryUpsertDto dto, CancellationToken ct)
    {
        var entity = await db.Categories.FindAsync([id], ct) ?? throw new NotFoundException("Category", id);
        if (IsProtected(id) && !string.Equals(dto.Name.Trim(), entity.Name, StringComparison.Ordinal))
            throw new ConflictException("The Uncategorized category cannot be renamed.");

        var newSlug = dto.Slug is null ? entity.Slug : await UniqueCategorySlugAsync(dto.Slug, id, ct);
        var labelsChange = entity.Name != dto.Name.Trim() || entity.Slug != newSlug;

        entity.Name = dto.Name.Trim();
        entity.Slug = newSlug;
        entity.Description = dto.Description;
        entity.DisplayOrder = dto.DisplayOrder ?? entity.DisplayOrder;
        entity.IsActive = IsProtected(id) || dto.IsActive;
        await db.SaveChangesAsync(ct);

        var resync = labelsChange
            ? await db.MarkPendingAsync(db.Topics.Where(t => t.SubCategory.CategoryId == id).Select(t => t.Id), ct)
            : 0;
        return new(await GetCategoryAsync(id, ct), resync);
    }

    public async Task DeleteCategoryAsync(int id, CancellationToken ct)
    {
        if (IsProtected(id)) throw new ConflictException("The Uncategorized category cannot be deleted.");
        var entity = await db.Categories.FindAsync([id], ct) ?? throw new NotFoundException("Category", id);
        var subCount = await db.SubCategories.CountAsync(s => s.CategoryId == id, ct);
        if (subCount > 0)
            throw new ConflictException($"'{entity.Name}' still has {subCount} sub-categor{(subCount == 1 ? "y" : "ies")}. Move or delete them first.");
        db.Categories.Remove(entity);
        await db.SaveChangesAsync(ct);
    }

    public Task ReorderCategoriesAsync(IReadOnlyList<int> ids, CancellationToken ct) =>
        ReorderAsync(db.Categories, ids, (c, o) => c.DisplayOrder = o, ct);

    // ---------- SubCategories ----------

    private static IQueryable<SubCategoryDto> SubQuery(IQueryable<SubCategory> source) => source.AsNoTracking()
        .Select(s => new SubCategoryDto(s.Id, s.CategoryId, s.Category.Name, s.Name, s.Slug, s.Description,
            s.DisplayOrder, s.IsActive, s.CreatedAt, s.Topics.Count));

    public async Task<IReadOnlyList<SubCategoryDto>> GetSubCategoriesAsync(int? categoryId, bool includeInactive, CancellationToken ct) =>
        await SubQuery(db.SubCategories
            .Where(s => (categoryId == null || s.CategoryId == categoryId) && (includeInactive || s.IsActive))
            .OrderBy(s => s.DisplayOrder).ThenBy(s => s.Name))
            .ToListAsync(ct);

    public async Task<SubCategoryDto> GetSubCategoryAsync(int id, CancellationToken ct) =>
        await SubQuery(db.SubCategories.Where(s => s.Id == id)).FirstOrDefaultAsync(ct) ?? throw new NotFoundException("SubCategory", id);

    public async Task<SubCategoryDto> CreateSubCategoryAsync(SubCategoryUpsertDto dto, CancellationToken ct)
    {
        await EnsureExists(db.Categories, dto.CategoryId, "Category", ct);
        var slug = await UniqueSubSlugAsync(dto.CategoryId, dto.Slug ?? dto.Name, null, ct);
        var order = dto.DisplayOrder ?? (await db.SubCategories.Where(s => s.CategoryId == dto.CategoryId)
            .MaxAsync(s => (int?)s.DisplayOrder, ct) ?? 0) + 1;
        var entity = new SubCategory
        {
            CategoryId = dto.CategoryId, Name = dto.Name.Trim(), Slug = slug, Description = dto.Description,
            DisplayOrder = order, IsActive = dto.IsActive
        };
        db.SubCategories.Add(entity);
        await db.SaveChangesAsync(ct);
        return await GetSubCategoryAsync(entity.Id, ct);
    }

    public async Task<TaxonomyChangeResult<SubCategoryDto>> UpdateSubCategoryAsync(int id, SubCategoryUpsertDto dto, CancellationToken ct)
    {
        var entity = await db.SubCategories.FindAsync([id], ct) ?? throw new NotFoundException("SubCategory", id);
        if (id == KnownIds.UncategorizedSubCategoryId && (dto.CategoryId != entity.CategoryId || dto.Name.Trim() != entity.Name))
            throw new ConflictException("The Uncategorized sub-category cannot be renamed or moved.");
        await EnsureExists(db.Categories, dto.CategoryId, "Category", ct);

        var slugSource = dto.Slug ?? (dto.CategoryId != entity.CategoryId ? entity.Slug : null);
        var newSlug = slugSource is null ? entity.Slug : await UniqueSubSlugAsync(dto.CategoryId, slugSource, id, ct);
        var labelsChange = entity.Name != dto.Name.Trim() || entity.Slug != newSlug || entity.CategoryId != dto.CategoryId;

        entity.CategoryId = dto.CategoryId;
        entity.Name = dto.Name.Trim();
        entity.Slug = newSlug;
        entity.Description = dto.Description;
        entity.DisplayOrder = dto.DisplayOrder ?? entity.DisplayOrder;
        entity.IsActive = dto.IsActive;
        await db.SaveChangesAsync(ct);

        var resync = labelsChange
            ? await db.MarkPendingAsync(db.Topics.Where(t => t.SubCategoryId == id).Select(t => t.Id), ct)
            : 0;
        return new(await GetSubCategoryAsync(id, ct), resync);
    }

    public async Task DeleteSubCategoryAsync(int id, CancellationToken ct)
    {
        if (id == KnownIds.UncategorizedSubCategoryId) throw new ConflictException("The Uncategorized sub-category cannot be deleted.");
        var entity = await db.SubCategories.FindAsync([id], ct) ?? throw new NotFoundException("SubCategory", id);
        var count = await db.Topics.CountAsync(t => t.SubCategoryId == id, ct);
        if (count > 0)
            throw new ConflictException($"'{entity.Name}' still has {count} topic{(count == 1 ? "" : "s")}. Move or delete them first.");
        db.SubCategories.Remove(entity);
        await db.SaveChangesAsync(ct);
    }

    public Task ReorderSubCategoriesAsync(IReadOnlyList<int> ids, CancellationToken ct) =>
        ReorderAsync(db.SubCategories, ids, (s, o) => s.DisplayOrder = o, ct);

    // ---------- Topics ----------

    private static IQueryable<TopicDto> TopicQuery(IQueryable<Topic> source) => source.AsNoTracking()
        .Select(t => new TopicDto(t.Id, t.SubCategoryId, t.SubCategory.Name, t.SubCategory.CategoryId,
            t.SubCategory.Category.Name, t.Name, t.Slug, t.Description, t.DisplayOrder, t.IsActive, t.CreatedAt,
            t.Pages.Count, t.Posts.Count));

    public async Task<IReadOnlyList<TopicDto>> GetTopicsAsync(int? subCategoryId, bool includeInactive, CancellationToken ct) =>
        await TopicQuery(db.Topics
            .Where(t => (subCategoryId == null || t.SubCategoryId == subCategoryId) && (includeInactive || t.IsActive))
            .OrderBy(t => t.DisplayOrder).ThenBy(t => t.Name))
            .ToListAsync(ct);

    public async Task<TopicDto> GetTopicAsync(int id, CancellationToken ct) =>
        await TopicQuery(db.Topics.Where(t => t.Id == id)).FirstOrDefaultAsync(ct) ?? throw new NotFoundException("Topic", id);

    public async Task<TopicDto> CreateTopicAsync(TopicUpsertDto dto, CancellationToken ct)
    {
        await EnsureExists(db.SubCategories, dto.SubCategoryId, "SubCategory", ct);
        var slug = await UniqueTopicSlugAsync(dto.SubCategoryId, dto.Slug ?? dto.Name, null, ct);
        var order = dto.DisplayOrder ?? (await db.Topics.Where(t => t.SubCategoryId == dto.SubCategoryId)
            .MaxAsync(t => (int?)t.DisplayOrder, ct) ?? 0) + 1;
        var entity = new Topic
        {
            SubCategoryId = dto.SubCategoryId, Name = dto.Name.Trim(), Slug = slug, Description = dto.Description,
            DisplayOrder = order, IsActive = dto.IsActive
        };
        db.Topics.Add(entity);
        await db.SaveChangesAsync(ct);
        return await GetTopicAsync(entity.Id, ct);
    }

    public async Task<TaxonomyChangeResult<TopicDto>> UpdateTopicAsync(int id, TopicUpsertDto dto, CancellationToken ct)
    {
        var entity = await db.Topics.FindAsync([id], ct) ?? throw new NotFoundException("Topic", id);
        if (id == KnownIds.UncategorizedTopicId && (dto.SubCategoryId != entity.SubCategoryId || dto.Name.Trim() != entity.Name))
            throw new ConflictException("The Uncategorized topic cannot be renamed or moved.");
        await EnsureExists(db.SubCategories, dto.SubCategoryId, "SubCategory", ct);

        var slugSource = dto.Slug ?? (dto.SubCategoryId != entity.SubCategoryId ? entity.Slug : null);
        var newSlug = slugSource is null ? entity.Slug : await UniqueTopicSlugAsync(dto.SubCategoryId, slugSource, id, ct);
        var labelsChange = entity.Name != dto.Name.Trim() || entity.Slug != newSlug || entity.SubCategoryId != dto.SubCategoryId;

        entity.SubCategoryId = dto.SubCategoryId;
        entity.Name = dto.Name.Trim();
        entity.Slug = newSlug;
        entity.Description = dto.Description;
        entity.DisplayOrder = dto.DisplayOrder ?? entity.DisplayOrder;
        entity.IsActive = dto.IsActive;
        await db.SaveChangesAsync(ct);

        var resync = labelsChange ? await db.MarkPendingAsync(db.Topics.Where(t => t.Id == id).Select(t => t.Id), ct) : 0;
        return new(await GetTopicAsync(id, ct), resync);
    }

    public async Task DeleteTopicAsync(int id, CancellationToken ct)
    {
        if (id == KnownIds.UncategorizedTopicId) throw new ConflictException("The Uncategorized topic cannot be deleted.");
        var entity = await db.Topics.FindAsync([id], ct) ?? throw new NotFoundException("Topic", id);
        var pages = await db.Pages.CountAsync(p => p.TopicId == id, ct);
        var posts = await db.Posts.CountAsync(p => p.TopicId == id, ct);
        if (pages + posts > 0)
            throw new ConflictException($"'{entity.Name}' still has {pages} page(s) and {posts} post(s). Move or delete them first.");
        db.Topics.Remove(entity);
        await db.SaveChangesAsync(ct);
    }

    public Task ReorderTopicsAsync(IReadOnlyList<int> ids, CancellationToken ct) =>
        ReorderAsync(db.Topics, ids, (t, o) => t.DisplayOrder = o, ct);

    // ---------- helpers ----------

    private async Task ReorderAsync<T>(DbSet<T> set, IReadOnlyList<int> ids, Action<T, int> setOrder, CancellationToken ct)
        where T : class
    {
        var items = await set.Where(e => ids.Contains(EF.Property<int>(e, "Id"))).ToListAsync(ct);
        if (items.Count != ids.Distinct().Count()) throw new BadRequestException("One or more ids were not found.");
        var byId = items.ToDictionary(e => (int)db.Entry(e).Property("Id").CurrentValue!);
        for (var i = 0; i < ids.Count; i++) setOrder(byId[ids[i]], i + 1);
        await db.SaveChangesAsync(ct);
    }

    private static async Task EnsureExists<T>(DbSet<T> set, int id, string name, CancellationToken ct) where T : class
    {
        if (!await set.AnyAsync(e => EF.Property<int>(e, "Id") == id, ct)) throw new NotFoundException(name, id);
    }

    private Task<string> UniqueCategorySlugAsync(string source, int? exceptId, CancellationToken ct) =>
        SlugHelper.MakeUniqueAsync(SlugHelper.Slugify(source),
            s => db.Categories.AnyAsync(c => c.Slug == s && c.Id != exceptId, ct));

    private Task<string> UniqueSubSlugAsync(int categoryId, string source, int? exceptId, CancellationToken ct) =>
        SlugHelper.MakeUniqueAsync(SlugHelper.Slugify(source),
            s => db.SubCategories.AnyAsync(c => c.CategoryId == categoryId && c.Slug == s && c.Id != exceptId, ct));

    private Task<string> UniqueTopicSlugAsync(int subCategoryId, string source, int? exceptId, CancellationToken ct) =>
        SlugHelper.MakeUniqueAsync(SlugHelper.Slugify(source),
            s => db.Topics.AnyAsync(c => c.SubCategoryId == subCategoryId && c.Slug == s && c.Id != exceptId, ct));
}
