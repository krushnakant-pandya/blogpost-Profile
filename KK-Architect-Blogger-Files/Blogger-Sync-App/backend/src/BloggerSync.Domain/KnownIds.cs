namespace BloggerSync.Domain;

/// <summary>Ids of seeded rows the application relies on.</summary>
public static class KnownIds
{
    /// <summary>Bucket for content pulled from Blogger whose labels match no Topic.</summary>
    public const int UncategorizedCategoryId = 10;
    public const int UncategorizedSubCategoryId = 10;
    public const int UncategorizedTopicId = 10;

    /// <summary>SubCategory/Topic name that is not emitted as a Blogger label.</summary>
    public const string GeneralName = "General";
}
