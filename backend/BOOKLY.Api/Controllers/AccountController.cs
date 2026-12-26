using System.ComponentModel.DataAnnotations;
using System.Data;
using BOOKLY.Api.Constants;
using BOOKLY.Api.Data;
using BOOKLY.Api.Entities;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BOOKLY.Api.Controllers;

[ApiController]
[Route("api/account")]
[Authorize(Policy = AppPolicies.RequireCustomer)]
public sealed class AccountController(ApplicationDbContext db, UserManager<ApplicationUser> users) : ControllerBase
{
    private int UserId => int.TryParse(users.GetUserId(User), out var id) ? id : 0;

    public sealed record ProfileInput(
        [Required, StringLength(150)] string FullName,
        [StringLength(20), RegularExpression(@"^[0-9+\-\s]{8,20}$")] string? PhoneNumber);

    public sealed record PasswordInput([Required] string CurrentPassword, [Required, MinLength(8)] string NewPassword);

    public sealed record AddressInput(
        [Required, StringLength(150)] string ReceiverName,
        [Required, StringLength(20), RegularExpression(@"^[0-9+\-\s]{8,20}$")] string Phone,
        [Required, StringLength(100)] string Province,
        [Required, StringLength(100)] string District,
        [Required, StringLength(100)] string Ward,
        [Required, StringLength(255)] string AddressLine,
        bool IsDefault);

    [HttpGet("profile")]
    public async Task<IActionResult> Profile()
    {
        var user = await users.GetUserAsync(User);
        return user is null ? Unauthorized() : Ok(new { user.FullName, user.Email, user.PhoneNumber });
    }

    [HttpPut("profile")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> UpdateProfile(ProfileInput input)
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();
        if (string.IsNullOrWhiteSpace(input.FullName))
            return BadRequest(new { message = "Họ tên không được để trống." });
        user.FullName = input.FullName.Trim();
        user.PhoneNumber = string.IsNullOrWhiteSpace(input.PhoneNumber) ? null : input.PhoneNumber.Trim();
        user.UpdatedAt = DateTime.UtcNow;
        var result = await users.UpdateAsync(user);
        return result.Succeeded ? NoContent() : BadRequest(new { message = string.Join("; ", result.Errors.Select(e => e.Description)) });
    }

    [HttpPut("password")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> ChangePassword(PasswordInput input)
    {
        var user = await users.GetUserAsync(User);
        if (user is null) return Unauthorized();
        var result = await users.ChangePasswordAsync(user, input.CurrentPassword, input.NewPassword);
        return result.Succeeded ? NoContent() : BadRequest(new { message = string.Join("; ", result.Errors.Select(e => e.Description)) });
    }

    [HttpGet("addresses")]
    public async Task<IActionResult> Addresses(CancellationToken ct)
    {
        var id = UserId;
        if (id <= 0) return Unauthorized();
        return Ok(await db.ShippingAddresses.AsNoTracking().Where(x => x.UserId == id)
            .OrderByDescending(x => x.IsDefault).ThenBy(x => x.Id)
            .Select(x => new { x.Id, x.ReceiverName, x.Phone, x.Province, x.District, x.Ward, x.AddressLine, x.IsDefault })
            .ToListAsync(ct));
    }

    [HttpPost("addresses")]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> CreateAddress(AddressInput input, CancellationToken ct) => SaveAddress(null, input, ct);

    [HttpPut("addresses/{id:int}")]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> EditAddress(int id, AddressInput input, CancellationToken ct) => SaveAddress(id, input, ct);

    private async Task<IActionResult> SaveAddress(int? addressId, AddressInput input, CancellationToken ct)
    {
        var userId = UserId;
        if (userId <= 0) return Unauthorized();
        if (new[] { input.ReceiverName, input.Phone, input.Province, input.District, input.Ward, input.AddressLine }
            .Any(string.IsNullOrWhiteSpace))
            return BadRequest(new { message = "Vui lòng nhập đầy đủ địa chỉ giao hàng." });

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var addresses = await db.ShippingAddresses.Where(x => x.UserId == userId).OrderBy(x => x.Id).ToListAsync(ct);
        ShippingAddress? address = addressId.HasValue ? addresses.SingleOrDefault(x => x.Id == addressId) : new ShippingAddress { UserId = userId };
        if (address is null) return NotFound();
        if (!addressId.HasValue)
        {
            db.ShippingAddresses.Add(address);
            addresses.Add(address);
        }
        address.ReceiverName = input.ReceiverName.Trim();
        address.Phone = input.Phone.Trim();
        address.Province = input.Province.Trim();
        address.District = input.District.Trim();
        address.Ward = input.Ward.Trim();
        address.AddressLine = input.AddressLine.Trim();

        // A customer's address book has exactly one default whenever it is non-empty.
        var chosen = input.IsDefault ? address : addresses.FirstOrDefault(x => x != address && x.IsDefault)
            ?? addresses.FirstOrDefault(x => x != address) ?? address;
        foreach (var item in addresses) item.IsDefault = ReferenceEquals(item, chosen);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return NoContent();
    }

    [HttpDelete("addresses/{id:int}")]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> DeleteAddress(int id, CancellationToken ct)
    {
        var userId = UserId;
        if (userId <= 0) return Unauthorized();
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        var addresses = await db.ShippingAddresses.Where(x => x.UserId == userId).OrderBy(x => x.Id).ToListAsync(ct);
        var address = addresses.SingleOrDefault(x => x.Id == id);
        if (address is null) return NotFound();
        addresses.Remove(address);
        db.ShippingAddresses.Remove(address);
        var chosen = addresses.FirstOrDefault(x => x.IsDefault) ?? addresses.FirstOrDefault();
        foreach (var item in addresses) item.IsDefault = ReferenceEquals(item, chosen);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return NoContent();
    }
}
