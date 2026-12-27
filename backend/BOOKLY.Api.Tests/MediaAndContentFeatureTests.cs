using System.Reflection;
using System.Text;
using BOOKLY.Api.Controllers;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Options;

namespace BOOKLY.Api.Tests;

public class MediaAndContentFeatureTests
{
    private static readonly byte[] ValidPngHeader =
        [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D];

    private static readonly byte[] ValidJpegHeader =
        [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01];

    private static readonly byte[] ValidWebpHeader =
        [(byte)'R', (byte)'I', (byte)'F', (byte)'F', 0x24, 0x00, 0x00, 0x00, (byte)'W', (byte)'E', (byte)'B', (byte)'P'];

    [Fact]
    public void ImageUploadValidator_AcceptsValidJpegPngAndWebp()
    {
        var png = ImageUploadValidator.ValidateImage("page1.png", 1024, ValidPngHeader, 5 * 1024 * 1024);
        Assert.Equal(".png", png.Extension);
        Assert.Equal("image/png", png.ContentType);

        var jpg = ImageUploadValidator.ValidateImage("cover.JPEG", 2048, ValidJpegHeader, 5 * 1024 * 1024);
        Assert.Equal(".jpg", jpg.Extension);
        Assert.Equal("image/jpeg", jpg.ContentType);

        var webp = ImageUploadValidator.ValidateImage("banner.webp", 4096, ValidWebpHeader, 5 * 1024 * 1024);
        Assert.Equal(".webp", webp.Extension);
        Assert.Equal("image/webp", webp.ContentType);
    }

    [Fact]
    public void ImageUploadValidator_RejectsSpoofedBytesOversizedOrInvalidFolder()
    {
        // PNG extension but JPEG magic bytes
        Assert.Throws<ImageFileValidationException>(() =>
            ImageUploadValidator.ValidateImage("spoof.png", 1024, ValidJpegHeader, 5 * 1024 * 1024));

        // Disguised HTML/SVG bytes
        var fakeBytes = Encoding.UTF8.GetBytes("<svg onload=x>");
        Assert.Throws<ImageFileValidationException>(() =>
            ImageUploadValidator.ValidateImage("evil.jpg", fakeBytes.Length, fakeBytes, 5 * 1024 * 1024));

        // Exceeds 5 MB limit
        Assert.Throws<ImageFileValidationException>(() =>
            ImageUploadValidator.ValidateImage("huge.png", 5 * 1024 * 1024 + 1, ValidPngHeader, 5 * 1024 * 1024));

        // Path traversal / unsupported folder
        Assert.Throws<ImageFileValidationException>(() => ImageUploadValidator.NormalizeFolder("../secrets"));
        Assert.Throws<ImageFileValidationException>(() => ImageUploadValidator.NormalizeFolder("avatars"));
        Assert.Equal("banners", ImageUploadValidator.NormalizeFolder("  BANNERS "));
    }

    [Fact]
    public void ImageUploadValidator_ValidatesMediaUrlsAndNavigationLinks()
    {
        Assert.True(ImageUploadValidator.IsSafeMediaUrl("/uploads/books/abc123.webp"));
        Assert.True(ImageUploadValidator.IsSafeMediaUrl("/figma/e0f4651716c7d84f.png"));
        Assert.True(ImageUploadValidator.IsSafeMediaUrl("https://res.cloudinary.com/demo/image/upload/bookly/books/a.jpg"));
        Assert.False(ImageUploadValidator.IsSafeMediaUrl("/uploads/../appsettings.json"));
        Assert.False(ImageUploadValidator.IsSafeMediaUrl("javascript:alert(1)"));

        Assert.True(ImageUploadValidator.IsSafeNavigationLink("#/books?category=van-hoc"));
        Assert.True(ImageUploadValidator.IsSafeNavigationLink("https://bookly.vn/offers"));
        Assert.False(ImageUploadValidator.IsSafeNavigationLink("javascript:void(0)"));
    }

    [Fact]
    public void CloudinaryStorageService_ComputeSignature_SortsKeysSkipsBlankAndMatchesSha1()
    {
        var parameters = new Dictionary<string, string>
        {
            ["timestamp"] = "1315060510",
            ["public_id"] = "sample_image",
            ["eager"] = "w_400,h_300,c_pad|w_260,h_200,c_crop",
            ["ignored_empty"] = "   "
        };

        var signature = CloudinaryFileStorageService.ComputeSignature(parameters, "abcd");

        // Canonical string: eager=w_400,h_300,c_pad|w_260,h_200,c_crop&public_id=sample_image&timestamp=1315060510abcd
        Assert.Equal("bfd09f95f331f558cbd1320e67aa8d488770583e", signature);
    }

    [Fact]
    public async Task LocalFileStorageService_SavesValidatedImageAndReturnsRelativeUrl()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"bookly-upload-test-{Guid.NewGuid():N}");
        try
        {
            var env = new StubWebHostEnvironment(tempRoot);
            var options = Options.Create(new StorageOptions
            {
                Provider = "Local",
                LocalPath = tempRoot,
                PublicBasePath = "/uploads",
                MaxFileSizeBytes = 5 * 1024 * 1024
            });

            var service = new LocalFileStorageService(env, options);
            await using var stream = new MemoryStream(ValidPngHeader);
            var formFile = new FormFile(stream, 0, ValidPngHeader.Length, "file", "sample-cover.png");

            var result = await service.UploadImageAsync(formFile, "books");

            Assert.Equal("Local", result.Provider);
            Assert.Equal("books", result.Folder);
            Assert.StartsWith("/uploads/books/", result.Url);
            Assert.EndsWith(".png", result.Url);
            Assert.True(File.Exists(Path.Combine(tempRoot, "books", result.FileName)));
        }
        finally
        {
            if (Directory.Exists(tempRoot))
            {
                Directory.Delete(tempRoot, recursive: true);
            }
        }
    }

    [Theory]
    [InlineData(typeof(AdminUploadsController), nameof(AdminUploadsController.UploadImage))]
    [InlineData(typeof(BookPreviewsController), nameof(BookPreviewsController.SavePreviewPages))]
    [InlineData(typeof(AdminBannersController), nameof(AdminBannersController.Create))]
    [InlineData(typeof(AdminBannersController), nameof(AdminBannersController.Update))]
    [InlineData(typeof(AdminBannersController), nameof(AdminBannersController.UpdateStatus))]
    [InlineData(typeof(AdminBannersController), nameof(AdminBannersController.Delete))]
    public void NewMutatingAdminEndpoints_RequireAntiForgeryToken(Type controllerType, string actionName)
    {
        var method = controllerType.GetMethod(actionName);
        Assert.NotNull(method);

        var hasAntiforgery = method!.GetCustomAttribute<ValidateAntiForgeryTokenAttribute>() != null;
        Assert.True(hasAntiforgery, $"{controllerType.Name}.{actionName} must require [ValidateAntiForgeryToken].");
    }

    private sealed class StubWebHostEnvironment : IWebHostEnvironment
    {
        public StubWebHostEnvironment(string root)
        {
            ContentRootPath = root;
            WebRootPath = root;
        }

        public string ApplicationName { get; set; } = "BOOKLY.Api.Tests";
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
        public string WebRootPath { get; set; }
        public string EnvironmentName { get; set; } = "Development";
        public string ContentRootPath { get; set; }
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
