using BOOKLY.Api.Services;

namespace BOOKLY.Api.Tests;

public class BookLookupNormalizationTests
{
    [Theory]
    [InlineData(null, null)]
    [InlineData("", null)]
    [InlineData("   \t\r\n  ", null)]
    [InlineData("  Nguyễn   Nhật   Ánh  ", "Nguyễn Nhật Ánh")]
    [InlineData("NXB Trẻ", "NXB Trẻ")]
    public void NormalizeLookupName_TrimsAndCollapsesWhitespace(string? input, string? expected)
    {
        Assert.Equal(expected, BookService.NormalizeLookupName(input));
    }

    [Fact]
    public void NormalizeUniqueLookupNames_DeduplicatesCaseInsensitivelyAndSkipsBlankEntries()
    {
        var input = new[]
        {
            "  Nguyễn   Nhật Ánh ",
            "",
            "   ",
            "nguyễn nhật ánh",
            "Dale Carnegie",
            "DALE   CARNEGIE"
        };

        var result = BookService.NormalizeUniqueLookupNames(input, "Tên tác giả", 150);

        Assert.Equal(2, result.Count);
        Assert.Equal("Nguyễn Nhật Ánh", result[0]);
        Assert.Equal("Dale Carnegie", result[1]);
    }

    [Fact]
    public void NormalizeUniqueLookupNames_RejectsNamesExceedingMaxLength()
    {
        var tooLong = new string('A', 151);

        var ex = Assert.Throws<BookValidationException>(() =>
            BookService.NormalizeUniqueLookupNames(new[] { tooLong }, "Tên tác giả", 150));

        Assert.Contains("150", ex.Message);
    }
}
