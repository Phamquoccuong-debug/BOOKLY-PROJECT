namespace BOOKLY.Api.Services;

/// <summary>
/// Configuration options for unified media upload storage (Local disk or Cloudinary).
/// Configure via appsettings or environment variables (e.g. Storage__Provider=Cloudinary).
/// </summary>
public class StorageOptions
{
    public const string SectionName = "Storage";

    /// <summary>
    /// Active storage provider: "Local" (default) or "Cloudinary".
    /// </summary>
    public string Provider { get; set; } = "Local";

    /// <summary>
    /// Optional custom filesystem directory for local uploads.
    /// Defaults to {WebRootPath or ContentRootPath/wwwroot}/uploads when empty.
    /// </summary>
    public string LocalPath { get; set; } = string.Empty;

    /// <summary>
    /// Public URL prefix served by static files middleware for Local uploads.
    /// </summary>
    public string PublicBasePath { get; set; } = "/uploads";

    /// <summary>
    /// Maximum allowed image file size in bytes (default: 5 MB).
    /// </summary>
    public long MaxFileSizeBytes { get; set; } = 5 * 1024 * 1024;

    /// <summary>
    /// Cloudinary credentials and folder settings used when Provider is "Cloudinary".
    /// </summary>
    public CloudinaryStorageOptions Cloudinary { get; set; } = new();
}

public class CloudinaryStorageOptions
{
    public string CloudName { get; set; } = string.Empty;
    public string ApiKey { get; set; } = string.Empty;
    public string ApiSecret { get; set; } = string.Empty;
    public string BaseFolder { get; set; } = "bookly";
}
