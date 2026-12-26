using BOOKLY.Api.Services;

namespace BOOKLY.Api.Tests;

public class CartSelectionTests
{
    [Fact] public void NullMeansAll() => Assert.Null(CartSelection.Validate(null, new[] { 1, 2 }));
    [Fact] public void SelectSubset() => Assert.Equal(new[] { 2 }, CartSelection.Validate(new[] { 2 }, new[] { 1, 2 })!.Order());
    [Fact] public void EmptyRejected() => Assert.Throws<OrderValidationException>(() => CartSelection.Validate(Array.Empty<int>(), new[] { 1 }));
    [Fact] public void ForeignRejected() => Assert.Throws<OrderValidationException>(() => CartSelection.Validate(new[] { 9 }, new[] { 1 }));
    [Fact] public void DuplicateRejected() => Assert.Throws<OrderValidationException>(() => CartSelection.Validate(new[] { 1, 1 }, new[] { 1 }));
}
