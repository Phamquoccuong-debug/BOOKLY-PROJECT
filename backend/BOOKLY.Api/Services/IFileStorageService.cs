using Microsoft.AspNetCore.Http;

namespace BOOKLY.Api.Services;

public record ImageUploadResult(
    string Url,
    string Provider,
    string Folder,
    string FileName,
    long SizeBytes,
    string ContentType);

public class ImageFileValidationException : Exception
{
    public ImageFileValidationException(string message) : base(message) { }
}

/// <summary>
/// Abstraction for uploading image assets to local server disk or cloud storage (Cloudinary).
/// </summary>
public interface IFileStorageService
{
    Task<ImageUploadResult> UploadImageAsync(
        IFormFile file,
        string folder,
        CancellationToken cancellationToken = default);
}

/// <summary>
/// Strict image validation using allowed folder whitelist, file size cap, file extension,
/// and binary magic bytes (JPEG, PNG, WebP).
/// </summary>
public static class ImageUploadValidator
{
    private static readonly HashSet<string> AllowedFolders = new(StringComparer.OrdinalIgnoreCase)
    {
        "books",
        "previews",
        "banners"
    };

    public static string NormalizeFolder(string? folder)
    {
        var normalized = string.IsNullOrWhiteSpace(folder)
            ? "books"
            : folder.Trim().ToLowerInvariant();

        if (!AllowedFolders.Contains(normalized))
        {
            throw new ImageFileValidationException(
                "Thư mục lưu ảnh không hợp lệ. Chỉ chấp nhận: books, previews, banners.");
        }

        return normalized;
    }

    public static (string Extension, string ContentType) ValidateImage(
        string? fileName,
        long length,
        ReadOnlySpan<byte> headerBytes,
        long maxSizeBytes)
    {
        if (length <= 0)
        {
            throw new ImageFileValidationException("Tệp ảnh trống hoặc không hợp lệ.");
        }

        if (length > maxSizeBytes)
        {
            var maxMb = Math.Round(maxSizeBytes / (1024d * 1024d), 1);
            throw new ImageFileValidationException(
                $"Dung lượng ảnh vượt quá giới hạn cho phép ({maxMb:0.#} MB).");
        }

        var ext = Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant();
        if (ext is not (".jpg" or ".jpeg" or ".png" or ".webp"))
        {
            throw new ImageFileValidationException(
                "Chỉ hỗ trợ định dạng ảnh JPG, JPEG, PNG hoặc WebP.");
        }

        var detected = DetectFormat(headerBytes);
        if (detected is null)
        {
            throw new ImageFileValidationException(
                "Nội dung tệp không phải ảnh hợp lệ (chỉ chấp nhận JPEG, PNG, WebP).");
        }

        var expectedCanonicalExt = ext == ".jpeg" ? ".jpg" : ext;
        if (!string.Equals(expectedCanonicalExt, detected.Value.Extension, StringComparison.OrdinalIgnoreCase))
        {
            throw new ImageFileValidationException(
                "Phần mở rộng tệp không khớp với định dạng ảnh thực tế.");
        }

        return detected.Value;
    }

    public static async Task<(string Extension, string ContentType)> ValidateFormFileAsync(
        IFormFile? file,
        long maxSizeBytes,
        CancellationToken cancellationToken = default)
    {
        if (file is null || file.Length <= 0)
        {
            throw new ImageFileValidationException("Vui lòng chọn tệp ảnh để tải lên.");
        }

        var header = new byte[12];
        await using var stream = file.OpenReadStream();
        var read = await stream.ReadAsync(header.AsMemory(0, header.Length), cancellationToken);
        return ValidateImage(file.FileName, file.Length, header.AsSpan(0, read), maxSizeBytes);
    }

    public static bool IsSafeMediaUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
        {
            return false;
        }

        var trimmed = url.Trim();
        if (trimmed.StartsWith("/uploads/", StringComparison.OrdinalIgnoreCase) ||
            trimmed.StartsWith("/figma/", StringComparison.OrdinalIgnoreCase))
        {
            return !trimmed.Contains("..", StringComparison.Ordinal);
        }

        return Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) &&
               (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
    }

    public static bool IsSafeNavigationLink(string? link)
    {
        if (string.IsNullOrWhiteSpace(link))
        {
            return true;
        }

        var trimmed = link.Trim();
        if (trimmed.StartsWith("#/", StringComparison.Ordinal) ||
            trimmed.StartsWith("/", StringComparison.Ordinal))
        {
            return true;
        }

        return Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) &&
               (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
    }

    private static (string Extension, string ContentType)? DetectFormat(ReadOnlySpan<byte> header)
    {
        // JPEG: FF D8 FF
        if (header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
        {
            return (".jpg", "image/jpeg");
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (header.Length >= 8 &&
            header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
            header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A)
        {
            return (".png", "image/png");
        }

        // WebP: RIFF....WEBP
        if (header.Length >= 12 &&
            header[0] == (byte)'R' && header[1] == (byte)'I' && header[2] == (byte)'F' && header[3] == (byte)'F' &&
            header[8] == (byte)'W' && header[9] == (byte)'E' && header[10] == (byte)'B' && header[11] == (byte)'P')
        {
            return (".webp", "image/webp");
        }

        return null;
    }
}
