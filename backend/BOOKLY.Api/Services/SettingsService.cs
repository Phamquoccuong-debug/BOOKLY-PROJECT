using System.Globalization;
using BOOKLY.Api.Data;
using BOOKLY.Api.DTOs.Settings;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service implementation for reading and updating system settings in SQL Server.
/// Never falls back to hardcoded defaults if configuration data is missing or corrupted.
/// </summary>
public class SettingsService : ISettingsService
{
    private readonly ApplicationDbContext _context;

    public SettingsService(ApplicationDbContext context)
    {
        _context = context;
    }

    public async Task<ShippingFeeDto> GetShippingFeeAsync(CancellationToken cancellationToken = default)
    {
        var setting = await _context.SystemSettings
            .AsNoTracking()
            .Where(s => s.Key == ISettingsService.ShippingFeeKey)
            .Select(s => new
            {
                s.Key,
                s.Value,
                s.Description,
                s.UpdatedAt
            })
            .FirstOrDefaultAsync(cancellationToken);

        if (setting == null)
        {
            throw new SettingsNotFoundException(
                "Không tìm thấy cấu hình phí vận chuyển (SHIPPING_FEE) trong hệ thống.");
        }

        if (!long.TryParse(
                setting.Value?.Trim(),
                NumberStyles.Integer,
                CultureInfo.InvariantCulture,
                out var shippingFee) ||
            shippingFee < 0)
        {
            throw new SettingsConfigurationException(
                "Giá trị cấu hình phí vận chuyển (SHIPPING_FEE) trong hệ thống không hợp lệ.");
        }

        return new ShippingFeeDto
        {
            Key = setting.Key,
            ShippingFee = shippingFee,
            Description = setting.Description,
            UpdatedAt = setting.UpdatedAt.Kind == DateTimeKind.Utc
                ? setting.UpdatedAt
                : DateTime.SpecifyKind(setting.UpdatedAt, DateTimeKind.Utc)
        };
    }

    public async Task<ShippingFeeDto> UpdateShippingFeeAsync(
        UpdateShippingFeeDto dto,
        int actorUserId,
        CancellationToken cancellationToken = default)
    {
        if (dto == null || !dto.ShippingFee.HasValue)
            throw new SettingsValidationException("Phí vận chuyển là bắt buộc.");

        if (dto.ShippingFee.Value < 0)
            throw new SettingsValidationException("Phí vận chuyển phải lớn hơn hoặc bằng 0.");

        if (actorUserId <= 0)
            throw new SettingsValidationException("Không xác định được người thực hiện cập nhật cấu hình.");

        var normalizedValue = dto.ShippingFee.Value.ToString(CultureInfo.InvariantCulture);
        var now = DateTime.UtcNow;

        var rowsAffected = await _context.SystemSettings
            .Where(s => s.Key == ISettingsService.ShippingFeeKey)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(s => s.Value, normalizedValue)
                .SetProperty(s => s.UpdatedBy, actorUserId)
                .SetProperty(s => s.UpdatedAt, now), cancellationToken);

        if (rowsAffected == 0)
        {
            throw new SettingsNotFoundException(
                "Không tìm thấy cấu hình phí vận chuyển (SHIPPING_FEE) để cập nhật.");
        }

        return await GetShippingFeeAsync(cancellationToken);
    }
}
