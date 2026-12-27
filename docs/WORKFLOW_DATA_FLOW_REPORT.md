# Báo Cáo Workflow & Luồng Dữ Liệu Hệ Thống BOOKLY

Tài liệu này mô tả chi tiết **luồng xử lý (workflow)** và **đường đi của dữ liệu từ file nào đến file nào** cho từng hành động trong hệ thống **BOOKLY** (Frontend React + TypeScript + Vite và Backend ASP.NET Core 10 + EF Core + SQL Server).

---

## 1. Kiến Trúc Tổng Thể & Đường Đi Dữ Liệu Chuẩn

Mọi hành động của người dùng trong BOOKLY đều đi qua một đường ống (pipeline) nhất quán gồm 7 lớp:

```mermaid
flowchart LR
    UI["1. UI Page / Component<br/>frontend/src/pages/*"] --> CTX["2. State Context (nếu dùng chung)<br/>Auth / Cart / Favorites"]
    UI --> SVC_FE["3. Frontend API Service<br/>frontend/src/services/*.ts"]
    CTX --> SVC_FE
    SVC_FE -->|"HTTP + Cookie BOOKLY.Auth<br/>+ X-CSRF-TOKEN (nếu ghi)"| MW["4. ASP.NET Core Pipeline<br/>backend/BOOKLY.Api/Program.cs"]
    MW --> CTRL["5. API Controller<br/>Controllers/*Controller.cs"]
    CTRL --> SVC_BE["6. Business Service / Rules<br/>Services/*"]
    SVC_BE --> DBCTX["7. EF Core DbContext & Entities<br/>Data/ApplicationDbContext.cs<br/>Entities/*.cs"]
    DBCTX --> SQL[("SQL Server<br/>BookstoreDB")]
    BG["Background Worker<br/>OrderExpirationHostedService.cs"] -->|"Quét mỗi 60s"| SVC_BE
    SEED["Startup Seeder<br/>Data/DbSeeder.cs"] -->|"Khởi tạo Role & Settings"| DBCTX
```

### Quy ước chung cho mọi request

| Thành phần | File đảm nhiệm | Vai trò trên đường đi dữ liệu |
|---|---|---|
| **Khởi chạy SPA & Routing** | `frontend/src/main.tsx` → `frontend/src/App.tsx` | Đọc `window.location.hash` (`#/books`, `#/account`, `#/checkout`, `#/admin/promotions`...), bọc toàn bộ app trong `<AuthProvider>`, `<CartProvider>` và `<FavoritesProvider>`. |
| **Cấu hình địa chỉ API** | `frontend/src/config/api.ts` | Cung cấp `API_BASE_URL` (mặc định `http://localhost:5000`). |
| **Bảo vệ CSRF cho mọi thao tác ghi** | `frontend/src/services/authService.ts` (`fetchCsrfToken`) → `backend/BOOKLY.Api/Controllers/AuthController.cs` (`GET /api/auth/csrf-token`) | Toàn bộ endpoint `POST` / `PUT` / `PATCH` / `DELETE` trong hệ thống đều gắn `[ValidateAntiForgeryToken]`, yêu cầu header `X-CSRF-TOKEN` khớp cookie `BOOKLY.Antiforgery` (`credentials: 'include'`). |
| **Middleware, CORS, Lỗi & Xác thực** | `backend/BOOKLY.Api/Program.cs` | Chạy theo thứ tự: `UseCors` (đọc `Cors:AllowedOrigins` từ `appsettings`) → `UseExceptionHandler` (trả JSON 500 chuẩn) → `UseAuthentication` (`BOOKLY.Auth` + `OnValidatePrincipal` kiểm tra `Status == "ACTIVE"` & `SecurityStamp` theo thời gian thực) → `UseAuthorization` (`Constants/AppRoles.cs`) → `MapControllers()` → `DbSeeder.SeedAsync`. |
| **Chuẩn hóa UTC toàn cục** | `backend/BOOKLY.Api/Data/ApplicationDbContext.cs` | `ConfigureConventions` đăng ký `UtcDateTimeConverter` & `NullableUtcDateTimeConverter` để mọi cột `datetime2` đọc từ SQL Server luôn mang `DateTimeKind.Utc` (`...Z`). |

---

## 2. Nhóm 1: Khởi Tạo, Xác Thực, Hồ Sơ & Sổ Địa Chỉ

### 2.1. Khởi tạo ứng dụng & khôi phục phiên đăng nhập
- **Đường đi dữ liệu:** `frontend/src/main.tsx` → `App.tsx` → `AuthContext.tsx` (`getCurrentUser` trong `authService.ts`) → `GET /api/auth/me` → `Program.cs` (`OnValidatePrincipal`) → `AuthController.cs` (`GetCurrentUser`) → trả `CurrentUserResponseDto`. Khi `user.role === 'Customer'`, cả `CartContext.tsx` và `FavoritesContext.tsx` tự động tải dữ liệu đồng bộ từ server.

### 2.2. Đăng ký (`#/register`), Đăng nhập (`#/login`) & Đăng xuất
- **Đăng ký:** `pages/Register/index.tsx` → `authService.ts` (`POST /api/auth/register`) → `AuthController.cs` (`Register`) tạo user trong `Users` + gán vai trò `Customer` trong `UserRoles` trong cùng transaction (`201 Created`).
- **Đăng nhập:** `pages/Login/index.tsx` → `authService.ts` (`POST /api/auth/login`) → `AuthController.cs` (`Login`) kiểm tra mật khẩu & lockout (5 lần sai / 15 phút), cấp cookie HttpOnly `BOOKLY.Auth` → `AuthContext.refreshUser()`.
- **Đăng xuất:** `Header.tsx` / `Account/index.tsx` → `AuthContext.logout()` → `POST /api/auth/logout` → `AuthController.Logout` xóa cookie → `CartContext` và `FavoritesContext` tự reset về rỗng.

### 2.3. Hồ sơ cá nhân, Đổi mật khẩu & Sổ địa chỉ (`#/account`, `#/addresses` — Chỉ `Customer`)
- **Đường đi dữ liệu:** `pages/Account/index.tsx` → `services/accountService.ts` (dùng `services/storefrontService.ts`) → `Controllers/AccountController.cs` (`api/account`, policy `RequireCustomer`):
  - `GET /api/account/profile` & `PUT /api/account/profile`: đọc/cập nhật `FullName`, `PhoneNumber` trong bảng `Users`.
  - `PUT /api/account/password`: đổi mật khẩu qua `UserManager.ChangePasswordAsync`.
  - `GET /api/account/addresses`, `POST /api/account/addresses`, `PUT /api/account/addresses/{id}`, `DELETE /api/account/addresses/{id}`: quản lý bảng `ShippingAddresses` trong transaction `IsolationLevel.Serializable` để đảm bảo sổ địa chỉ luôn có đúng 1 địa chỉ `IsDefault = true` khi không rỗng.

---

## 3. Nhóm 2: Khám Phá Storefront, Sách Yêu Thích & Đánh Giá

### 3.1. Trang chủ (`#/`), Mục lục (`#/books`), Sách bán chạy & Chi tiết sách (`#/books/{id}`)
- **Trang chủ & Khuyến mãi công khai:** `pages/Home/index.tsx` + `HeroSection.tsx` + `ActivePromotions.tsx` gọi `GET /api/books`, `GET /api/categories` và `GET /api/promotions/active`.
- **Mục lục & Sắp xếp:** `pages/Books/index.tsx` → `bookService.ts` → `GET /api/books` → `BooksController.cs` → `BookService.cs` (`GetPublicBooksAsync`):
  - Hỗ trợ tìm kiếm (`Search`), lọc `CategoryId`/`CategorySlug`, phân trang và sắp xếp (`newest`, `title_asc`, `price_asc`, `price_desc`, `best_selling` dựa trên đơn `COMPLETED`).
  - Tính tồn kho khả dụng `AvailableStock = Math.Max(0, Inventory.QuantityOnHand - Inventory.QuantityReserved)` cùng `AverageRating`, `ReviewCount`, `SoldQuantity`.
- **Chi tiết sách:** `pages/BookDetail/index.tsx` → `GET /api/books/{id}` → `BookService.GetPublicBookByIdAsync` trả `BookDetailDto`.

### 3.2. Sách yêu thích (`#/favorites` — Chỉ `Customer`)
- **Đường đi dữ liệu:**
  - Trạng thái toàn cục: `context/FavoritesContext.tsx` + `context/useFavorites.ts` gọi `GET /api/account/favorites` khi `Customer` đăng nhập.
  - Bật/tắt yêu thích: `components/ui/FavoriteButton.tsx` gọi `toggle(bookId)` → `PUT /api/account/favorites/{bookId}` hoặc `DELETE /api/account/favorites/{bookId}` → `Controllers/FavoritesController.cs` → bảng `Favorites`.
  - Trang danh sách yêu thích: `pages/Account/FavoritesContent.tsx` đọc `ids` từ `useFavorites()` và nạp chi tiết từng sách qua `bookService.getPublicBookById`.

### 3.3. Đánh giá sách từ đơn đã mua (`BookReviewSection`)
- **Đường đi dữ liệu:** `pages/BookDetail/components/BookReviewSection.tsx` → `services/reviewService.ts` → `Controllers/BookReviewsController.cs` → bảng `BookReviews`:
  - `GET /api/books/{bookId}/reviews` (`[AllowAnonymous]`): trả danh sách đánh giá phân trang, `totalCount`, `averageRating`.
  - `GET /api/account/reviews/{bookId}` (`RequireCustomer`): kiểm tra điều kiện `eligible` (khách có `OrderItem` thuộc đơn `OrderStatus == Completed && PaymentStatus == Paid`) và đánh giá hiện có của khách.
  - `PUT /api/account/reviews/{bookId}` & `DELETE /api/account/reviews/{bookId}` (`RequireCustomer` + CSRF): tạo/sửa/xóa đánh giá 1–5 sao.

---

## 4. Nhóm 3: Giỏ Hàng, Tích Chọn Thanh Toán, Voucher & Vòng Đời Đơn Hàng

### 4.1. Giỏ hàng & Tích chọn sản phẩm (`#/cart` — Chỉ `Customer`)
- **Đường đi dữ liệu:** `pages/Cart/index.tsx` ↔ `context/CartContext.tsx` ↔ `services/cartService.ts` ↔ `Controllers/CartController.cs` ↔ `Services/CartService.cs`:
  - Các thao tác `POST /api/cart/items`, `PUT /api/cart/items/{bookId}`, `DELETE /api/cart/items/{bookId}`, `DELETE /api/cart` đều khóa hàng giỏ cha (`Carts`) bằng `ExecuteUpdateAsync` theo thứ tự cha → con, đối chiếu tồn kho trong `Inventory`, và trả lại `CartDto` mới nhất.
  - Trên UI, khách có thể tích chọn từng món khả dụng (`SelectedBookIds`), kiểm tra báo giá mã giảm giá qua `components/ui/VoucherBox.tsx` + `useVoucherQuote.ts` (`POST /api/promotions/quote` → `PromotionsController.Quote` → `PromotionRules.Calculate`), sau đó chuyển sang `#/checkout?selected=...&voucher=...`.

### 4.2. Đặt hàng (`COD` hoặc `VNPAY`) — Giao Dịch Trọng Tâm (`#/checkout`)

```mermaid
sequenceDiagram
    autonumber
    participant UI as Checkout/index.tsx
    participant OS_FE as orderService.ts
    participant CTRL as OrdersController.cs
    participant SVC as OrderService.cs
    participant DB as SQL Server (BookstoreDB)
    participant CART as CartContext.tsx

    UI->>OS_FE: checkoutOrder(CheckoutRequestPayload + selectedBookIds + promotionCode)
    OS_FE->>CTRL: GET /api/auth/csrf-token
    OS_FE->>CTRL: POST /api/orders/checkout (+ Cookie & X-CSRF-TOKEN)
    CTRL->>SVC: CheckoutAsync(userId, CheckoutRequestDto)
    Note over SVC,DB: BeginTransaction (ReadCommitted)
    SVC->>DB: Khóa Carts (X-lock qua ExecuteUpdateAsync) & đọc CartItems
    SVC->>DB: Lọc SelectedBookIds (CartSelection.Validate) & sắp xếp BookId ASC
    SVC->>DB: Đọc SystemSettings (Key = SHIPPING_FEE)
    SVC->>DB: Nếu có PromotionCode -> PromotionRules.Calculate & UPDATE Promotions (UsedCount += 1 nguyên tử)
    SVC->>DB: Kiểm tra Book ACTIVE & AvailableStock >= Quantity
    SVC->>DB: INSERT Orders (COD: CONFIRMED / VNPAY: PENDING_PAYMENT + ExpiresAt UTC +15p)
    SVC->>DB: INSERT OrderItems (snapshot giá & tên sách)
    SVC->>DB: UPDATE Inventory nguyên tử (QuantityReserved += Qty)
    SVC->>DB: INSERT InventoryLogs (Reason = ORDER_RESERVE)
    SVC->>DB: INSERT Payments (và PaymentTransactions + TxnRef nếu VNPAY)
    SVC->>DB: DELETE chỉ các CartItems đã mua (ExecuteDeleteAsync)
    Note over SVC,DB: Commit Transaction
    SVC-->>CTRL: OrderDetailDto (UTC ...Z)
    CTRL-->>OS_FE: 201 Created (OrderDetailDto)
    OS_FE-->>UI: { ok: true, data: order }
    UI->>CART: refreshCart()
    UI->>UI: Điều hướng sang #/orders/{order.id}
```

### 4.3. Chi tiết đơn hàng, Mô phỏng VNPAY Sandbox, Tự hủy & Quét hết hạn
- **Lịch sử & Chi tiết đơn:** `pages/Orders/index.tsx` (`GET /api/orders/my`) và `pages/OrderDetail/index.tsx` (`GET /api/orders/{orderId}`) gọi `OrderService` (tự chạy Lazy Expiration `ExpireOrderIfNeededAsync` khi đọc chi tiết đơn quá hạn).
- **Mô phỏng VNPAY (`POST /api/orders/{orderId}/mock-vnpay-callback`):**
  - Kiểm soát bởi cờ cấu hình `Payment:AllowMockVnpay` (`true` ở Development, `false` mặc định ở Production) trong `OrdersController.cs`.
  - **Nhánh `PAID`:** Cập nhật `PaymentTransactions.Status = "PAID"` (ghi `GatewayTxnNo`, `CompletedAt`), `Payments.Status = "PAID"`, `Orders.OrderStatus = "CONFIRMED"`, `Orders.PaymentStatus = "PAID"`, `Orders.PaidAt = nowUtc`.
  - **Nhánh `FAILED`:** Cập nhật giao dịch hiện tại `FAILED` và sinh 1 bản ghi `PaymentTransactions` mới (`PENDING`) với `TxnRef` mới để khách thử lại trong thời hạn `ExpiresAt`.
- **Khách hàng tự hủy (`POST /api/orders/{orderId}/cancel`):**
  - **COD:** Cho phép hủy ở trạng thái `CONFIRMED` hoặc `PROCESSING` (trước khi chuyển `SHIPPING`).
  - **VNPAY:** Chỉ cho phép tự hủy khi `PENDING_PAYMENT` (chặn tự hủy nếu đã `PAID`).
  - Khi hủy: giảm nguyên tử `Inventory.QuantityReserved -= qty`, ghi `InventoryLogs (Reason = "ORDER_RELEASE")`, và nếu đơn chưa thanh toán có dùng voucher thì hoàn `Promotions.UsedCount -= 1`.
- **Tự hủy quá hạn 15 phút:** `Services/OrderExpirationHostedService.cs` quét mỗi 60 giây qua `IOrderService.ExpirePendingOrdersAsync()`, chuyển đơn `PENDING_PAYMENT` quá `ExpiresAt` sang `CANCELLED` / `EXPIRED`, hoàn `QuantityReserved` và hoàn lượt voucher.

---

## 5. Nhóm 4: Quản Trị & Vận Hành (`Admin` / `Staff`)

### 5.1. Vòng đời trạng thái đơn hàng (`#/admin/orders` — `Staff` / `Admin`)

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: Checkout VNPAY (ORDER_RESERVE)
    [*] --> CONFIRMED: Checkout COD (ORDER_RESERVE)
    PENDING_PAYMENT --> CONFIRMED: VNPAY Mock PAID
    PENDING_PAYMENT --> CANCELLED: Khách hủy / Quá 15p / Admin hủy (ORDER_RELEASE)
    CONFIRMED --> PROCESSING: Staff/Admin xác nhận xử lý
    CONFIRMED --> CANCELLED: Khách hủy COD / Admin hủy (ORDER_RELEASE)
    PROCESSING --> SHIPPING: Xuất kho giao (ORDER_CONFIRM: QuantityOnHand -= qty & QuantityReserved -= qty)
    PROCESSING --> CANCELLED: Khách hủy COD / Admin hủy (ORDER_RELEASE)
    SHIPPING --> COMPLETED: Giao thành công (COD -> PaymentStatus = PAID)
```

- **Lưu ý nghiệp vụ:** Theo `OrderService.cs`, hệ thống chỉ cho phép hủy đơn **trước khi chuyển sang `SHIPPING`** (chưa hỗ trợ nhánh hoàn hàng sau `SHIPPING`). Khi `Admin`/`Staff` hủy đơn VNPAY đã `PAID` trước `SHIPPING`, `Payments.RequiresReview` được bật `true` để soát xét hoàn tiền thủ công và không hoàn lượt voucher tự động.
- **Đường đi dữ liệu:** `pages/AdminOrders/index.tsx` ↔ `services/orderService.ts` ↔ `Controllers/AdminOrdersController.cs` (`api/admin/orders`, `RequireStaffOrAdmin`) ↔ `Services/OrderService.cs`.

### 5.2. Quản lý Mã ưu đãi / Voucher (`#/admin/promotions` — Chỉ `Admin`)
- `pages/AdminPromotions/index.tsx` ↔ `services/promotionService.ts` ↔ `AdminPromotionsController` (`Controllers/PromotionsController.cs`, `api/admin/promotions`, `RequireAdmin`) ↔ `PromotionRules.cs` ↔ bảng `Promotions`:
  - `GET /api/admin/promotions`: danh sách mã ưu đãi.
  - `POST /api/admin/promotions` & `PUT /api/admin/promotions/{id}` (có CSRF): tạo/sửa điều kiện (`Code`, `DiscountType`, `DiscountValue`, `MinOrderAmount`, `StartAt`, `EndAt`, `UsageLimit`, `IsActive`, bảo vệ không cho `UsageLimit < UsedCount`).

### 5.3. Cấu hình Phí vận chuyển động (`#/admin/settings` — Xem: `Staff`/`Admin`, Sửa: `Admin`)
- `pages/AdminSettings/index.tsx` ↔ `services/settingsService.ts` ↔ `Controllers/AdminSettingsController.cs` ↔ `Services/SettingsService.cs` ↔ bảng `SystemSettings` (`Key = "SHIPPING_FEE"`, `UpdatedBy`, `UpdatedAt`).
- Riêng endpoint đọc phía khách `GET /api/settings/shipping-fee` (`Controllers/SettingsController.cs`) yêu cầu `[Authorize]` (mọi tài khoản đã đăng nhập).

### 5.4. Danh mục, Sách, Tác giả/NXB & Kho
- **Danh mục (`#/admin/categories`, `RequireAdmin`):** `AdminCategories/index.tsx` ↔ `categoryService.ts` ↔ `AdminCategoriesController.cs` (tất cả `POST`/`PUT`/`PATCH` đều có `[ValidateAntiForgeryToken]`) ↔ `CategoryService.cs` ↔ `Categories`.
- **Sách (`#/admin/books`):** `AdminBooks/index.tsx` ↔ `bookService.ts` ↔ `AdminBooksController.cs` (`Staff` xem & sửa cơ bản `/basic`; `Admin` tạo, sửa đầy đủ, đổi trạng thái `ACTIVE`/`HIDDEN`) ↔ `BookService.cs` ↔ `Books`, `BookAuthors`, `Inventory`. Các API tra cứu `GET /api/authors` (`AuthorsController.cs`) và `GET /api/publishers` (`PublishersController.cs`) yêu cầu `RequireStaffOrAdmin`.
- **Kho (`#/admin/inventory`):** `AdminInventory/index.tsx` ↔ `inventoryService.ts` ↔ `AdminInventoryController.cs` ↔ `InventoryService.cs` ↔ `Inventory`, `InventoryLogs` (`InventoryLogDto` trả đầy đủ `ChangeQty`, `QuantityOnHandChange`, `QuantityReservedChange`).

---

## 6. Bảng Tra Cứu Nhanh: Bảng Cơ Sở Dữ Liệu ↔ Mã Nguồn

| Bảng SQL Server (`ApplicationDbContext.cs`) | Entity (`backend/BOOKLY.Api/Entities/`) | Controller / Service chính | Frontend Service & Page tương ứng |
|---|---|---|---|
| `Users`, `Roles`, `UserRoles`, `UserClaims`, `RoleClaims`, `UserLogins`, `UserTokens` | `ApplicationUser.cs`, `ApplicationRole.cs` | `AuthController.cs`, `AccountController.cs`, `UserRoleService.cs`, `DbSeeder.cs` | `authService.ts`, `accountService.ts`, `AuthContext.tsx`, `Login`, `Register`, `Account` |
| `ShippingAddresses` | `StorefrontEntities.cs` (`ShippingAddress`) | `AccountController.cs` | `accountService.ts`, `Account/index.tsx`, `Checkout/index.tsx` |
| `Categories` | `Category.cs` | `CategoriesController.cs`, `AdminCategoriesController.cs`, `CategoryService.cs` | `categoryService.ts`, `Home`, `Books`, `AdminCategories` |
| `Authors`, `Publishers` | `Author.cs`, `Publisher.cs` | `AuthorsController.cs`, `PublishersController.cs`, `BookService.cs` | `bookService.ts`, `AdminBooks` |
| `Books`, `BookAuthors` | `Book.cs`, `BookAuthor.cs` | `BooksController.cs`, `AdminBooksController.cs`, `BookService.cs` | `bookService.ts`, `Home`, `Books`, `BookDetail`, `AdminBooks` |
| `Favorites` | `StorefrontEntities.cs` (`Favorite`) | `FavoritesController.cs` | `storefrontService.ts`, `FavoritesContext.tsx`, `FavoriteButton.tsx`, `FavoritesContent.tsx` |
| `BookReviews` | `StorefrontEntities.cs` (`BookReview`) | `BookReviewsController.cs`, `BookService.cs` | `reviewService.ts`, `BookReviewSection.tsx` |
| `Promotions` | `StorefrontEntities.cs` (`Promotion`) | `PromotionsController.cs` (`AdminPromotionsController`), `PromotionRules.cs`, `OrderService.cs` | `promotionService.ts`, `VoucherBox.tsx`, `ActivePromotions.tsx`, `AdminPromotions` |
| `Inventory`, `InventoryLogs` | `Inventory.cs`, `InventoryLog.cs` | `AdminInventoryController.cs`, `InventoryService.cs`, `OrderService.cs`, `BookService.cs` | `inventoryService.ts`, `AdminInventory` |
| `Carts`, `CartItems` | `Cart.cs`, `CartItem.cs` | `CartController.cs`, `CartService.cs`, `CartSelection.cs`, `OrderService.cs` | `cartService.ts`, `CartContext.tsx`, `Cart`, `Checkout` |
| `Orders`, `OrderItems` | `Order.cs`, `OrderItem.cs` | `OrdersController.cs`, `AdminOrdersController.cs`, `OrderService.cs`, `OrderExpirationHostedService.cs` | `orderService.ts`, `Checkout`, `Orders`, `OrderDetail`, `AdminOrders` |
| `Payments`, `PaymentTransactions` | `Payment.cs`, `PaymentTransaction.cs` | `OrdersController.cs`, `OrderService.cs`, `OrderExpirationHostedService.cs` | `orderService.ts`, `OrderDetail`, `AdminOrders` |
| `SystemSettings` | `SystemSetting.cs` | `SettingsController.cs`, `AdminSettingsController.cs`, `SettingsService.cs`, `DbSeeder.cs` | `settingsService.ts`, `Cart`, `Checkout`, `AdminSettings` |
