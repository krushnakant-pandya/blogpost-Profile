namespace BloggerSync.Application.Sync;

/// <summary>Flattened Category > SubCategory > Topic path used for label mapping.</summary>
public record TopicPath(
    int TopicId,
    string CategoryName, string CategorySlug,
    string SubCategoryName, string SubCategorySlug,
    string TopicName, string TopicSlug)
{
    public string Display => string.Join(" › ", new[] { CategoryName, SubCategoryName, TopicName });
    public string SlugPath => $"{CategorySlug}/{SubCategorySlug}/{TopicSlug}";
}
