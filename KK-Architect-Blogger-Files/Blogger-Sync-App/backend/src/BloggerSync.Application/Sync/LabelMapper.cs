using BloggerSync.Domain;

namespace BloggerSync.Application.Sync;

/// <summary>Maps the app's hierarchy + tags to Blogger labels and back.</summary>
public static class LabelMapper
{
    private static readonly StringComparer Ci = StringComparer.OrdinalIgnoreCase;

    private static bool IsGeneral(string name) => Ci.Equals(name, KnownIds.GeneralName);

    /// <summary>
    /// Labels for a post: Category, SubCategory and Topic names (except "General"), then tags.
    /// Duplicates are removed ignoring case; first spelling wins.
    /// </summary>
    public static IReadOnlyList<string> BuildLabels(TopicPath path, IEnumerable<string> tags)
    {
        var labels = new List<string>();
        void Add(string? l)
        {
            if (string.IsNullOrWhiteSpace(l)) return;
            l = l.Trim();
            if (!labels.Contains(l, Ci)) labels.Add(l);
        }

        if (path.TopicId != KnownIds.UncategorizedTopicId)
        {
            Add(path.CategoryName);
            if (!IsGeneral(path.SubCategoryName)) Add(path.SubCategoryName);
            if (!IsGeneral(path.TopicName)) Add(path.TopicName);
        }
        foreach (var t in tags) Add(t);
        return labels;
    }

    public record Resolution(int TopicId, IReadOnlyList<string> Tags, bool Matched);

    /// <summary>
    /// Finds the most specific Topic whose Category (and SubCategory/Topic unless "General")
    /// names are all present in <paramref name="labels"/>. Labels not used by the match become tags.
    /// No match: the Uncategorized topic, and every label becomes a tag.
    /// </summary>
    public static Resolution Resolve(IEnumerable<string>? labels, IEnumerable<TopicPath> topics)
    {
        var list = (labels ?? []).Where(l => !string.IsNullOrWhiteSpace(l)).Select(l => l.Trim()).Distinct(Ci).ToList();
        var set = new HashSet<string>(list, Ci);

        TopicPath? best = null;
        var bestScore = -1;
        foreach (var p in topics.Where(t => t.TopicId != KnownIds.UncategorizedTopicId).OrderBy(t => t.TopicId))
        {
            if (!set.Contains(p.CategoryName)) continue;
            var subOk = IsGeneral(p.SubCategoryName) || set.Contains(p.SubCategoryName);
            var topicOk = IsGeneral(p.TopicName) || set.Contains(p.TopicName);
            if (!subOk || !topicOk) continue;

            var score = 1 + (IsGeneral(p.SubCategoryName) ? 0 : 1) + (IsGeneral(p.TopicName) ? 0 : 1);
            // Prefer a "General" topic over a deeper one only when equal score; ties keep lowest id.
            if (score > bestScore) { best = p; bestScore = score; }
        }

        if (best is null) return new Resolution(KnownIds.UncategorizedTopicId, list, false);

        var used = new HashSet<string>(Ci) { best.CategoryName };
        if (!IsGeneral(best.SubCategoryName)) used.Add(best.SubCategoryName);
        if (!IsGeneral(best.TopicName)) used.Add(best.TopicName);
        return new Resolution(best.TopicId, list.Where(l => !used.Contains(l)).ToList(), true);
    }
}
