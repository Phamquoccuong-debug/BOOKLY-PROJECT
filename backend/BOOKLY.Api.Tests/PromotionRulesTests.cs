using BOOKLY.Api.Entities;
using BOOKLY.Api.Services;

namespace BOOKLY.Api.Tests;

public class PromotionRulesTests
{
    private static readonly DateTime Now = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    private static Promotion Valid(string type, long value) => new()
    {
        Code = "BOOK", DiscountType = type, DiscountValue = value, MinOrderAmount = 100,
        StartAt = Now.AddDays(-1), EndAt = Now.AddDays(1), IsActive = true
    };
    [Fact] public void PercentageUsesSubtotal() => Assert.Equal(20000L, PromotionRules.Calculate(Valid("PERCENT", 20), 100000, Now));
    [Fact] public void FixedDiscountCannotExceedSubtotal() => Assert.Equal(10000L, PromotionRules.Calculate(Valid("FIXED", 30000), 10000, Now));
    [Fact] public void MinimumEnforced() => Assert.Throws<OrderValidationException>(() => PromotionRules.Calculate(Valid("FIXED", 10), 99, Now));
    [Fact] public void ExpiredRejected() => Assert.Throws<OrderValidationException>(() => PromotionRules.Calculate(Valid("FIXED", 10), 100, Now.AddDays(1)));
    [Fact] public void UsageLimitEnforced()
    {
        var promo = Valid("FIXED", 10); promo.UsageLimit = 1; promo.UsedCount = 1;
        Assert.Throws<OrderValidationException>(() => PromotionRules.Calculate(promo, 100, Now));
    }
    [Fact] public void CodeNormalized() => Assert.Equal("BOOK20", PromotionRules.NormalizeCode(" book20 "));
    [Fact] public void InvalidPercentageRejected() => Assert.Throws<OrderValidationException>(() => PromotionRules.Calculate(Valid("PERCENT", 101), 100, Now));
}
