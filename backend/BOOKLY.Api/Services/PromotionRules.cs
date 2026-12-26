using BOOKLY.Api.Entities;
using System.Text.RegularExpressions;

namespace BOOKLY.Api.Services;

public static class PromotionRules
{
    public static string NormalizeCode(string code)
    {
        var normalized = (code ?? "").Trim().ToUpperInvariant();
        if (!Regex.IsMatch(normalized, @"^[A-Z0-9_-]{1,50}$"))
            throw new OrderValidationException("Mã ưu đãi không hợp lệ.");
        return normalized;
    }

    public static void ValidateConfiguration(string type, long value, long minOrder, DateTime start, DateTime end, int? limit)
    {
        if (type is not ("FIXED" or "PERCENT") || value <= 0 || (type == "PERCENT" && value > 100)
            || minOrder < 0 || start >= end || limit.HasValue && limit.Value <= 0)
            throw new OrderValidationException("Điều kiện ưu đãi không hợp lệ.");
    }

    public static long Calculate(Promotion? promotion, long subtotal, DateTime utcNow)
    {
        if (promotion is null || !promotion.IsActive || utcNow < promotion.StartAt || utcNow >= promotion.EndAt
            || promotion.UsageLimit.HasValue && promotion.UsedCount >= promotion.UsageLimit.Value)
            throw new OrderValidationException("Mã ưu đãi không tồn tại, đã hết hạn hoặc hết lượt sử dụng.");
        ValidateConfiguration(promotion.DiscountType, promotion.DiscountValue, promotion.MinOrderAmount,
            promotion.StartAt, promotion.EndAt, promotion.UsageLimit);
        if (subtotal <= 0 || subtotal < promotion.MinOrderAmount)
            throw new OrderValidationException("Giá trị sách được chọn chưa đủ điều kiện áp dụng mã ưu đãi.");
        var discount = promotion.DiscountType == "PERCENT"
            ? (long)decimal.Floor((decimal)subtotal * promotion.DiscountValue / 100m)
            : promotion.DiscountValue;
        return Math.Min(subtotal, discount);
    }
}
