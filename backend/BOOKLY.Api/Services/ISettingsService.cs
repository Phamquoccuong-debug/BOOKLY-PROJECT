using BOOKLY.Api.DTOs.Settings;

namespace BOOKLY.Api.Services;

/// <summary>
/// Service interface for reading and managing system-wide configuration entries.
/// </summary>
public interface ISettingsService
{
    public const string ShippingFeeKey = "SHIPPING_FEE";

    Task<ShippingFeeDto> GetShippingFeeAsync(CancellationToken cancellationToken = default);

    Task<ShippingFeeDto> UpdateShippingFeeAsync(
        UpdateShippingFeeDto dto,
        int actorUserId,
        CancellationToken cancellationToken = default);
}
