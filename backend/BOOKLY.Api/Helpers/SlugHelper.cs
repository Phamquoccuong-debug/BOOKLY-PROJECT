using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace BOOKLY.Api.Helpers;

/// <summary>
/// Helper utility providing URL slug generation, normalization, and validation
/// with full Vietnamese Unicode diacritics removal and invariant casing.
/// </summary>
public static class SlugHelper
{
    private const int MaxSlugLength = 180;
    private static readonly Regex SlugRegex = new(@"^[a-z0-9]+(?:-[a-z0-9]+)*$", RegexOptions.Compiled);
    private static readonly Regex MultipleHyphensRegex = new(@"-{2,}", RegexOptions.Compiled);

    /// <summary>
    /// Generates a standardized, URL-safe slug from a human-readable title/name.
    /// Handles Vietnamese accents, trims whitespace, collapses separators into hyphens,
    /// and ensures the resulting slug does not exceed 180 characters or end with a trailing hyphen.
    /// </summary>
    /// <param name="input">The input string (e.g. category name).</param>
    /// <returns>A clean URL slug, or empty string if input contains no valid alphanumeric characters.</returns>
    public static string GenerateSlug(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
            return string.Empty;

        var normalized = NormalizeInternal(input);
        if (string.IsNullOrEmpty(normalized))
            return string.Empty;

        // Truncate to maximum 180 characters if needed
        if (normalized.Length > MaxSlugLength)
        {
            normalized = normalized.Substring(0, MaxSlugLength);
            normalized = normalized.TrimEnd('-');
        }

        return normalized;
    }

    /// <summary>
    /// Normalizes a slug entered by an Administrator.
    /// Cleans accents, casing, and special characters, but preserves the full length
    /// (does NOT silently truncate) so the calling layer can enforce max-length validation.
    /// </summary>
    /// <param name="input">The raw slug entered by user/admin.</param>
    /// <returns>The normalized slug string.</returns>
    public static string NormalizeSlug(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
            return string.Empty;

        return NormalizeInternal(input);
    }

    /// <summary>
    /// Validates whether a slug conforms to the strict URL slug format:
    /// ^[a-z0-9]+(?:-[a-z0-9]+)*$ with a maximum length of 180 characters.
    /// </summary>
    /// <param name="slug">The slug to validate.</param>
    /// <returns>True if valid; otherwise false.</returns>
    public static bool IsValidSlug(string? slug)
    {
        if (string.IsNullOrWhiteSpace(slug) || slug.Length > MaxSlugLength)
            return false;

        return SlugRegex.IsMatch(slug);
    }

    /// <summary>
    /// Core normalization engine:
    /// 1. Trims and lowercases using invariant rules.
    /// 2. Explicitly converts 'đ' and 'Đ' to 'd'.
    /// 3. Decomposes Unicode (FormD) to strip all non-spacing diacritical marks.
    /// 4. Converts all non-alphanumeric characters into hyphens.
    /// 5. Collapses multiple consecutive hyphens into a single hyphen.
    /// 6. Trims leading and trailing hyphens.
    /// </summary>
    private static string NormalizeInternal(string text)
    {
        text = text.Trim().ToLowerInvariant();

        // 1. Explicitly replace 'đ'/'Đ' as FormD decomposition does not separate their strokes
        var sb = new StringBuilder(text.Length);
        foreach (var ch in text)
        {
            if (ch == 'đ' || ch == 'Đ')
                sb.Append('d');
            else
                sb.Append(ch);
        }

        // 2. Remove all diacritical marks via FormD decomposition
        var formD = sb.ToString().Normalize(NormalizationForm.FormD);
        var noDiacritics = new StringBuilder(formD.Length);
        foreach (var ch in formD)
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) != UnicodeCategory.NonSpacingMark)
            {
                noDiacritics.Append(ch);
            }
        }

        var cleanText = noDiacritics.ToString().Normalize(NormalizationForm.FormC);

        // 3. Replace any character that is NOT [a-z0-9] with a hyphen
        var slugBuilder = new StringBuilder(cleanText.Length);
        foreach (var ch in cleanText)
        {
            if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9'))
            {
                slugBuilder.Append(ch);
            }
            else
            {
                slugBuilder.Append('-');
            }
        }

        // 4. Collapse consecutive hyphens into a single hyphen and trim both ends
        var collapsed = MultipleHyphensRegex.Replace(slugBuilder.ToString(), "-");
        return collapsed.Trim('-');
    }
}
