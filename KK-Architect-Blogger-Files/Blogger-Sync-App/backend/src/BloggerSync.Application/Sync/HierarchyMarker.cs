using System.Text.RegularExpressions;

namespace BloggerSync.Application.Sync;

/// <summary>
/// Hidden HTML comment written into content pushed to Blogger so a later pull can
/// put the item back under the same Topic: &lt;!--kb:topic=category/subcategory/topic--&gt;
/// Blogger Pages have no labels, so for Pages this marker is the only hierarchy information.
/// </summary>
public static partial class HierarchyMarker
{
    public static string Add(string html, TopicPath path) =>
        $"<!--kb:topic={path.SlugPath}-->" + Strip(html);

    public static string Strip(string? html) =>
        string.IsNullOrEmpty(html) ? string.Empty : Marker().Replace(html, string.Empty);

    /// <summary>Returns (categorySlug, subCategorySlug, topicSlug) when the marker is present.</summary>
    public static (string Category, string SubCategory, string Topic)? Read(string? html)
    {
        if (string.IsNullOrEmpty(html)) return null;
        var m = Marker().Match(html);
        return m.Success ? (m.Groups[1].Value, m.Groups[2].Value, m.Groups[3].Value) : null;
    }

    public static TopicPath? Find(string? html, IEnumerable<TopicPath> topics)
    {
        var r = Read(html);
        if (r is null) return null;
        var (c, s, t) = r.Value;
        return topics.FirstOrDefault(p =>
            string.Equals(p.CategorySlug, c, StringComparison.OrdinalIgnoreCase) &&
            string.Equals(p.SubCategorySlug, s, StringComparison.OrdinalIgnoreCase) &&
            string.Equals(p.TopicSlug, t, StringComparison.OrdinalIgnoreCase));
    }

    [GeneratedRegex(@"<!--\s*kb:topic=([a-z0-9-]+)/([a-z0-9-]+)/([a-z0-9-]+)\s*-->\s*", RegexOptions.IgnoreCase)]
    private static partial Regex Marker();
}
