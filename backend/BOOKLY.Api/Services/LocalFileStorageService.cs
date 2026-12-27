using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;

namespace BOOKLY.Api.Services;

/// <summary>
/// Stores uploaded images on the local filesystem under wwwroot/uploads (or Storage:LocalPath)
/// and returns a relative URL served by ASP.NET Core Static Files middleware.
/// </summary>
public class LocalFileStorageService : IFileStorageService
{
    private readonly IWebHostEnvironment _environment;
    private readonly StorageOptions _options;

    public LocalFileStorageService(
        IWebHostEnvironment environment,
        IOptions<StorageOptions> options)
    {
        _environment = environment;
        _options = options.Value;
    }

    public static string ResolveLocalRoot(IWebHostEnvironment environment, StorageOptions options)
    {
        if (!string.IsNullOrWhiteSpace(options.LocalPath))
        {
            return Path.IsPathRooted(options.LocalPath)
                ? Path.GetFullPath(options.LocalPath)
                : Path.GetFullPath(Path.Combine(environment.ContentRootPath, options.LocalPath));
        }

        var webRoot = string.IsNullOrWhiteSpace(environment.WebRootPath)
            ? Path.Combine(environment.ContentRootPath, "wwwroot")
            : environment.WebRootPath;

        return Path.GetFullPath(Path.Combine(webRoot, "uploads"));
    }

    public static string NormalizePublicBasePath(string? publicBasePath)
    {
        var raw = string.IsNullOrWhiteSpace(publicBasePath) ? "/uploads" : publicBasePath.Trim();
        if (!raw.StartsWith('/'))
        {
            raw = "/" + raw;
        }
        return raw.TrimEnd('/');
    }

    public async Task<ImageUploadResult> UploadImageAsync(
        IFormFile file,
        string folder,
        CancellationToken cancellationToken = default)
    {
        var safeFolder = ImageUploadValidator.NormalizeFolder(folder);
        var (extension, contentType) = await ImageUploadValidator.ValidateFormFileAsync(
            file,
            _options.MaxFileSizeBytes,
            cancellationToken);

        var rootDir = ResolveLocalRoot(_environment, _options);
        var targetDir = Path.GetFullPath(Path.Combine(rootDir, safeFolder));
        if (!targetDir.StartsWith(rootDir, StringComparison.OrdinalIgnoreCase))
        {
            throw new ImageFileValidationException("Đường dẫn lưu trữ không hợp lệ.");
        }

        Directory.CreateDirectory(targetDir);

        var fileName = $"{Guid.NewGuid():N}{extension}";
        var fullPath = Path.Combine(targetDir, fileName);

        await using (var output = new FileStream(fullPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
        {
            await file.CopyToAsync(output, cancellationToken);
        }

        var publicPrefix = NormalizePublicBasePath(_options.PublicBasePath);
        var url = $"{publicPrefix}/{safeFolder}/{fileName}";

        return new ImageUploadResult(
            Url: url,
            Provider: "Local",
            Folder: safeFolder,
            FileName: fileName,
            SizeBytes: file.Length,
            ContentType: contentType);
    }
}
