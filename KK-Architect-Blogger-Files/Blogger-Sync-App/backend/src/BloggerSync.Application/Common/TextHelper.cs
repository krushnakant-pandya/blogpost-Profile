using System.Net;
using System.Text.RegularExpressions;

namespace BloggerSync.Application.Common;

public static partial class TextHelper
{
    /// <summary>Plain text from HTML, whitespace collapsed, cut at a word boundary.</summary>
    public static string? Excerpt(string? html, int maxLength = 240)
    {
        if (string.IsNullOrWhiteSpace(html)) return null;
        var text = WebUtility.HtmlDecode(Spaces().Replace(Tags().Replace(html, " "), " ")).Trim();
        if (text.Length <= maxLength) return text.Length == 0 ? null : text;
        var cut = text[..maxLength];
        var lastSpace = cut.LastIndexOf(' ');
        return (lastSpace > maxLength / 2 ? cut[..lastSpace] : cut).TrimEnd() + "…";
    }

    public static List<string> NormalizeTags(IEnumerable<string>? tags) =>
        (tags ?? [])
            .SelectMany(t => t.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            .Where(t => t.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

    [GeneratedRegex("<[^>]+>|<!--.*?-->", RegexOptions.Singleline)]
    private static partial Regex Tags();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
