namespace BOOKLY.Api.Services;

public static class CartSelection
{
    /// <summary>Null preserves legacy checkout-all. An explicitly empty, duplicated,
    /// invalid or foreign-book selection is rejected rather than silently checking out all.</summary>
    public static HashSet<int>? Validate(IReadOnlyCollection<int>? requested, IEnumerable<int> cartBookIds)
    {
        if (requested is null) return null;
        var selected = requested.ToHashSet();
        if (requested.Count == 0 || requested.Count > 200 || selected.Count != requested.Count || selected.Any(id => id <= 0))
            throw new OrderValidationException("Danh sách sách được chọn không hợp lệ.");
        if (!selected.IsSubsetOf(cartBookIds))
            throw new OrderValidationException("Một hoặc nhiều sách đã chọn không còn trong giỏ hàng của bạn.");
        return selected;
    }
}
