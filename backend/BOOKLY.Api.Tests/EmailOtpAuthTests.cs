using System.Reflection;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Controllers;
using BOOKLY.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BOOKLY.Api.Tests;

public class EmailOtpAuthTests
{
    [Fact]
    public void GenerateSixDigitCode_ProducesValidSixDigitNumericStrings()
    {
        for (var i = 0; i < 20; i++)
        {
            var code = EmailOtpService.GenerateSixDigitCode();
            Assert.True(EmailOtpService.IsValidSixDigitCode(code), $"Expected 6 numeric digits, got '{code}'.");
        }
    }

    [Theory]
    [InlineData("123456", true)]
    [InlineData(" 004219 ", true)]
    [InlineData("12345", false)]
    [InlineData("1234567", false)]
    [InlineData("12ab56", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void IsValidSixDigitCode_ValidatesFormatStrictly(string? input, bool expected)
    {
        Assert.Equal(expected, EmailOtpService.IsValidSixDigitCode(input));
    }

    [Fact]
    public void ComputeCodeHash_NormalizesEmailAndSeparatesPurposes()
    {
        var hashLower = EmailOtpService.ComputeCodeHash("user@example.com", EmailOtpPurposes.Register, "123456");
        var hashUpper = EmailOtpService.ComputeCodeHash("  USER@EXAMPLE.COM ", EmailOtpPurposes.Register, "123456");
        var hashReset = EmailOtpService.ComputeCodeHash("user@example.com", EmailOtpPurposes.PasswordReset, "123456");

        Assert.Equal(64, hashLower.Length);
        Assert.Equal(hashLower, hashUpper);
        Assert.NotEqual(hashLower, hashReset);
    }

    [Theory]
    [InlineData(nameof(AuthController.SendRegisterOtp))]
    [InlineData(nameof(AuthController.Register))]
    [InlineData(nameof(AuthController.ForgotPassword))]
    [InlineData(nameof(AuthController.ResetPassword))]
    public void AuthOtpEndpoints_RequireAntiForgeryAndAuthRateLimit(string actionName)
    {
        var method = typeof(AuthController).GetMethod(actionName);
        Assert.NotNull(method);

        Assert.NotNull(method!.GetCustomAttribute<ValidateAntiForgeryTokenAttribute>());
        var rateLimit = method.GetCustomAttribute<EnableRateLimitingAttribute>();
        Assert.NotNull(rateLimit);
        Assert.Equal(RateLimitPolicies.Auth, rateLimit!.PolicyName);
    }
}
