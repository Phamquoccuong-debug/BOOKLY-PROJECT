using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BOOKLY.Api.Services;

/// <summary>
/// Uploads validated image files directly to Cloudinary using signed REST Upload API
/// (built-in HttpClient and SHA-1 signing without extra NuGet dependencies).
/// </summary>
public class CloudinaryFileStorageService : IFileStorageService
{
    public const string HttpClientName = "CloudinaryUploadClient";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly StorageOptions _options;
    private readonly ILogger<CloudinaryFileStorageService> _logger;

    public CloudinaryFileStorageService(
        IHttpClientFactory httpClientFactory,
        IOptions<StorageOptions> options,
        ILogger<CloudinaryFileStorageService> logger)
    {
        _httpClientFactory = httpClientFactory;
        _options = options.Value;
        _logger = logger;
    }

    /// <summary>
    /// Computes Cloudinary Upload API SHA-1 signature over alphabetically sorted non-empty parameters.
    /// </summary>
    public static string ComputeSignature(IDictionary<string, string> parameters, string apiSecret)
    {
        var canonical = string.Join(
            "&",
            parameters
                .Where(kv => !string.IsNullOrWhiteSpace(kv.Value))
                .OrderBy(kv => kv.Key, StringComparer.Ordinal)
                .Select(kv => $"{kv.Key}={kv.Value}"));

        var payload = Encoding.UTF8.GetBytes(canonical + apiSecret);
        var hash = SHA1.HashData(payload);
        return Convert.ToHexString(hash).ToLowerInvariant();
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

        var cloud = _options.Cloudinary;
        if (string.IsNullOrWhiteSpace(cloud.CloudName) ||
            string.IsNullOrWhiteSpace(cloud.ApiKey) ||
            string.IsNullOrWhiteSpace(cloud.ApiSecret))
        {
            throw new InvalidOperationException(
                "Chưa cấu hình đầy đủ Cloudinary (Storage:Cloudinary:CloudName, ApiKey, ApiSecret).");
        }

        var baseFolder = string.IsNullOrWhiteSpace(cloud.BaseFolder)
            ? "bookly"
            : cloud.BaseFolder.Trim().Trim('/');
        var targetFolder = $"{baseFolder}/{safeFolder}";
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds().ToString();

        var signParams = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["folder"] = targetFolder,
            ["timestamp"] = timestamp
        };
        var signature = ComputeSignature(signParams, cloud.ApiSecret);

        using var multipart = new MultipartFormDataContent();
        await using var fileStream = file.OpenReadStream();
        using var fileContent = new StreamContent(fileStream);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(contentType);

        var uploadFileName = $"{Guid.NewGuid():N}{extension}";
        multipart.Add(fileContent, "file", uploadFileName);
        multipart.Add(new StringContent(cloud.ApiKey), "api_key");
        multipart.Add(new StringContent(timestamp), "timestamp");
        multipart.Add(new StringContent(targetFolder), "folder");
        multipart.Add(new StringContent(signature), "signature");

        var endpoint = $"https://api.cloudinary.com/v1_1/{Uri.EscapeDataString(cloud.CloudName.Trim())}/image/upload";
        var client = _httpClientFactory.CreateClient(HttpClientName);

        using var response = await client.PostAsync(endpoint, multipart, cancellationToken);
        var rawBody = await response.Content.ReadAsStringAsync(cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError(
                "Cloudinary upload failed with HTTP {StatusCode}: {Body}",
                (int)response.StatusCode,
                rawBody);
            throw new InvalidOperationException(
                "Không thể tải ảnh lên dịch vụ lưu trữ Cloudinary. Vui lòng kiểm tra cấu hình và thử lại.");
        }

        using var jsonDoc = JsonDocument.Parse(rawBody);
        var root = jsonDoc.RootElement;
        var secureUrl = root.TryGetProperty("secure_url", out var secureProp)
            ? secureProp.GetString()
            : null;
        var fallbackUrl = root.TryGetProperty("url", out var urlProp)
            ? urlProp.GetString()
            : null;
        var resolvedUrl = !string.IsNullOrWhiteSpace(secureUrl) ? secureUrl : fallbackUrl;

        if (string.IsNullOrWhiteSpace(resolvedUrl))
        {
            throw new InvalidOperationException("Cloudinary không trả về đường dẫn ảnh hợp lệ.");
        }

        return new ImageUploadResult(
            Url: resolvedUrl,
            Provider: "Cloudinary",
            Folder: safeFolder,
            FileName: uploadFileName,
            SizeBytes: file.Length,
            ContentType: contentType);
    }
}
