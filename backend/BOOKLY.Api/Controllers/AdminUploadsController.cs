using BOOKLY.Api.Constants;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BOOKLY.Api.Controllers;

public class UploadImageRequest
{
    public IFormFile? File { get; set; }
    public string? Folder { get; set; } = "books";
}

/// <summary>
/// Unified image upload endpoint for Staff and Admin (book covers, preview pages, hero banners).
/// Automatically routes to Local filesystem or Cloudinary based on Storage:Provider configuration.
/// </summary>
[ApiController]
[Route("api/admin/uploads")]
[Authorize(Policy = AppPolicies.RequireStaffOrAdmin)]
public class AdminUploadsController : ControllerBase
{
    private readonly IFileStorageService _fileStorageService;
    private readonly ILogger<AdminUploadsController> _logger;

    public AdminUploadsController(
        IFileStorageService fileStorageService,
        ILogger<AdminUploadsController> logger)
    {
        _fileStorageService = fileStorageService;
        _logger = logger;
    }

    /// <summary>
    /// Uploads an image file (JPG, PNG, WebP up to 5 MB) into the requested folder (books, previews, banners).
    /// </summary>
    [HttpPost("image")]
    [ValidateAntiForgeryToken]
    [EnableRateLimiting(RateLimitPolicies.Upload)]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(6 * 1024 * 1024)]
    public async Task<IActionResult> UploadImage(
        [FromForm] UploadImageRequest request,
        CancellationToken cancellationToken)
    {
        if (request.File is null)
        {
            return BadRequest(new { message = "Vui lòng chọn tệp ảnh để tải lên." });
        }

        try
        {
            var result = await _fileStorageService.UploadImageAsync(
                request.File,
                request.Folder ?? "books",
                cancellationToken);

            return Ok(result);
        }
        catch (ImageFileValidationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            _logger.LogError(ex, "Image upload failed due to storage provider error.");
            return StatusCode(StatusCodes.Status502BadGateway, new { message = ex.Message });
        }
    }
}
