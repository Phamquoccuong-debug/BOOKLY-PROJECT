namespace BOOKLY.Api.Tests;

/// <summary>
/// Basic smoke test verifying that xUnit test engine operates properly.
/// </summary>
public class SmokeTests
{
    [Fact]
    public void BasicArithmetic_ShouldSucceed()
    {
        // Arrange
        int a = 1;
        int b = 2;

        // Act
        int result = a + b;

        // Assert
        Assert.Equal(3, result);
    }
}
