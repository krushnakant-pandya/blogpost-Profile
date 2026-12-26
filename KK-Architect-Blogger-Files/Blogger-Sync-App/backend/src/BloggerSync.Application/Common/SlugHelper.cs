using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace BloggerSync.Application.Common;

public static partial class SlugHelper
{
    /// <summary>"Hello, .NET World!" -> "hello-net-world". Max 120 characters.</summary>
    public static string Slugify(string? text, int maxLength = 120)
    {
        if (string.IsNullOrWhiteSpace(text)) return "item";
        var normalized = text.Trim().ToLowerInvariant().Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(normalized.Length);
        foreach (var ch in normalized)
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark) sb.Append(ch);
        var slug = NonAlnum().Replace(sb.ToString(), "-").Trim('-');
        if (slug.Length > maxLength) slug = slug[..maxLength].TrimEnd('-');
        return slug.Length == 0 ? "item" : slug;
    }

    /// <summary>Appends -2, -3 ... until <paramref name="exists"/> returns false.</summary>
    public static async Task<string> MakeUniqueAsync(string baseSlug, Func<string, Task<bool>> exists)
    {
        var slug = baseSlug;
        for (var i = 2; await exists(slug); i++)
        {
            var suffix = "-" + i;
            slug = (baseSlug.Length + suffix.Length > 120 ? baseSlug[..(120 - suffix.Length)] : baseSlug) + suffix;
        }
        return slug;
    }

    [GeneratedRegex("[^a-z0-9]+")]
    private static partial Regex NonAlnum();
}
