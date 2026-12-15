# Báo Cáo Workflow & Luồng Dữ Liệu Hệ Thống BOOKLY

Tài liệu này mô tả chi tiết **luồng xử lý (workflow)** và **đường đi của dữ liệu từ file nào đến file nào** cho từng hành động trong hệ thống **BOOKLY** (Frontend React + TypeScript + Vite và Backend ASP.NET Core 10 + EF Core + SQL Server).

---

## 1. Kiến Trúc Tổng Thể & Đường Đi Dữ Liệu Chuẩn

Mọi hành động của người dùng trong BOOKLY đều đi qua một đường ống (pipeline) nhất quán gồm 7 lớp:

```mermaid
flowchart LR
    UI["1. UI Page / Component<br/>frontend/src/pages/*"] --> CTX["2. State Context (nếu dùng chung)<br/>AuthContext / CartContext"]
    UI --> SVC_FE["3. Frontend API Service<br/>frontend/src/services/*.ts"]
    CTX --> SVC_FE
    SVC_FE -->|"HTTP + Cookie BOOKLY.Auth<br/>+ X-CSRF-TOKEN (nếu ghi)"| MW["4. ASP.NET Core Pipeline<br/>backend/BOOKLY.Api/Program.cs"]
    MW --> CTRL["5. API Controller<br/>Controllers/*Controller.cs"]
    CTRL --> SVC_BE["6. Business Service<br/>Services/*Service.cs"]
    SVC_BE --> DBCTX["7. EF Core DbContext & Entities<br/>Data/ApplicationDbContext.cs<br/>Entities/*.cs"]
    DBCTX --> SQL[("SQL Server<br/>BookstoreDB")]
    BG["Background Worker<br/>OrderExpirationHostedService.cs"] -->|"Quét mỗi 60s"| SVC_BE
```

### Quy ước chung cho mọi request

| Thành phần | File đảm nhiệm | Vai trò trên đường đi dữ liệu |
|---|---|---|
| **Khởi chạy SPA & Routing** | `frontend/src/main.tsx` → `frontend/src/App.tsx` | Đọc `window.location.hash` (`#/books`, `#/checkout`, `#/admin/orders`...), bọc toàn bộ app trong `<AuthProvider>` và `<CartProvider>`. |
| **Cấu hình địa chỉ API** | `frontend/src/config/api.ts` | Cung cấp `API_BASE_URL` (mặc định `http://localhost:5000`). |
| **Bảo vệ CSRF cho mọi thao tác ghi** | `frontend/src/services/authService.ts` (`fetchCsrfToken`) → `backend/BOOKLY.Api/Controllers/AuthController.cs` (`GET /api/auth/csrf-token`) | Trước mỗi request `POST` / `PUT` / `PATCH` / `DELETE`, Frontend gọi `GET /api/auth/csrf-token` để lấy token, gắn vào header `X-CSRF-TOKEN` và gửi kèm cookie `BOOKLY.Antiforgery` (`credentials: 'include'`). |
| **Middleware & Xác thực Cookie** | `backend/BOOKLY.Api/Program.cs` | Chạy theo thứ tự: `UseCors("AllowViteDev")` → `UseAuthentication()` (kiểm tra cookie `BOOKLY.Auth` + sự kiện `OnValidatePrincipal` truy vấn bảng `Users` kiểm tra `Status == "ACTIVE"` và `SecurityStamp` theo thời gian thực) → `UseAuthorization()` (chính sách trong `Constants/AppRoles.cs`) → `MapControllers()`. |
| **Đăng ký DI** | `backend/BOOKLY.Api/Program.cs` | Nối `IUserRoleService`, `ICategoryService`, `IBookService`, `IInventoryService`, `ICartService`, `ISettingsService`, `IOrderService` và `OrderExpirationHostedService`. |

---

## 2. Nhóm 1: Khởi Tạo Ứng Dụng, Xác Thực & Phân Quyền (Auth)

### 2.1. Khởi tạo ứng dụng & khôi phục phiên đăng nhập
- **Kích hoạt:** Người dùng mở trình duyệt tại `http://localhost:5173`.
- **Đường đi dữ liệu:**
  1. `frontend/src/main.tsx` → render `frontend/src/App.tsx` → mount `frontend/src/context/AuthContext.tsx` (`AuthProvider`).
  2. `AuthContext.tsx` (`useEffect` → `initAuth`) gọi `getCurrentUser()` trong `frontend/src/services/authService.ts`.
  3. `authService.ts` gửi `GET /api/auth/me` (kèm cookie `BOOKLY.Auth`).
  4. `backend/BOOKLY.Api/Program.cs` (`OnValidatePrincipal`) truy vấn `ApplicationDbContext.Users` xác minh `Status == "ACTIVE"` và `SecurityStamp` khớp cookie.
  5. `backend/BOOKLY.Api/Controllers/AuthController.cs` (`GetCurrentUser`) đọc user từ `UserManager<ApplicationUser>` + vai trò, trả `CurrentUserResponseDto` (`DTOs/Auth/CurrentUserResponseDto.cs`).
  6. Dữ liệu trả ngược: `authService.ts` → `AuthContext.tsx` cập nhật `user` & `status` (`authenticated` / `unauthenticated`) → `Header.tsx` hiển thị tên + role; nếu là `Customer`, `CartContext.tsx` tự động kích hoạt tải giỏ hàng.

### 2.2. Đăng ký tài khoản mới (`#/register`)
- **Đường đi dữ liệu:**
  1. `frontend/src/pages/Register/index.tsx` (dùng `components/ui/PasswordInput.tsx` và `components/auth/AuthBookShowcase.tsx`) thu thập `fullName`, `email`, `password`, `confirmPassword`.
  2. Gọi `register()` trong `frontend/src/services/authService.ts` → lấy CSRF token (`GET /api/auth/csrf-token`) → gửi `POST /api/auth/register`.
  3. `backend/BOOKLY.Api/Controllers/AuthController.cs` (`Register`) nhận `RegisterDto` (`DTOs/Auth/RegisterDto.cs`):
     - Tạo bản ghi trong bảng `Users` (`Entities/ApplicationUser.cs`) qua `UserManager.CreateAsync`.
     - Gán vai trò `Customer` (`Constants/AppRoles.cs`) vào bảng `UserRoles` qua `UserManager.AddToRoleAsync`.
     - Trả `201 Created` với `RegisterResponseDto` (`DTOs/Auth/RegisterResponseDto.cs`).
  4. `Register/index.tsx` hiển thị thông báo thành công và điều hướng sang `#/login`.

### 2.3. Đăng nhập (`#/login`)
- **Đường đi dữ liệu:**
  1. `frontend/src/pages/Login/index.tsx` thu thập `email`, `password` → gọi `login()` trong `frontend/src/services/authService.ts`.
  2. `authService.ts` gọi `GET /api/auth/csrf-token` → gửi `POST /api/auth/login` với payload `LoginPayload` (`types/auth.ts`).
  3. `backend/BOOKLY.Api/Controllers/AuthController.cs` (`Login`) nhận `LoginDto` (`DTOs/Auth/LoginDto.cs`):
     - Kiểm tra `Users` (`Status`, lockout sau 5 lần sai trong 15 phút) và mật khẩu qua `SignInManager.CheckPasswordSignInAsync`.
     - Tạo Cookie HttpOnly `BOOKLY.Auth` (hạn 8 giờ, sliding expiration) chứa claims `NameIdentifier`, `Role`, `SecurityStamp`.
     - Trả `200 OK` kèm `LoginResponseDto` (`DTOs/Auth/LoginResponseDto.cs`).
  4. `Login/index.tsx` gọi `refreshUser()` trong `frontend/src/context/AuthContext.tsx` → đồng bộ lại state `user` qua `/api/auth/me` → điều hướng về `#/` (hoặc URL đích).
  5. Khi `user.role === 'Customer'`, `frontend/src/context/CartContext.tsx` phát hiện `customerId` thay đổi và tự động tải giỏ hàng từ DB.

### 2.4. Đăng xuất
- **Đường đi dữ liệu:**
  1. Người dùng bấm nút **THOÁT** trên `frontend/src/components/layout/Header.tsx`.
  2. Gọi `logout()` từ `frontend/src/context/AuthContext.tsx` → gọi `logout()` trong `frontend/src/services/authService.ts`.
  3. `authService.ts` lấy CSRF token → gửi `POST /api/auth/logout`.
  4. `backend/BOOKLY.Api/Controllers/AuthController.cs` (`Logout`) gọi `SignInManager.SignOutAsync()` để xóa cookie `BOOKLY.Auth`.
  5. `AuthContext.tsx` đặt `user = null`, `status = 'unauthenticated'` → `CartContext.tsx` tự reset giỏ hàng về rỗng (`EMPTY_CART`).

---

## 3. Nhóm 2: Khám Phá Storefront (Công Khai — Guest & Customer)

### 3.1. Tải Trang Chủ (`#/`)
- **Đường đi dữ liệu:**
  1. `frontend/src/pages/Home/index.tsx` mount song song 4 section:
     - `Home/components/HeroSection.tsx` → gọi `getPublicBooks({ sortBy: 'newest', pageSize: 1 })` (`services/bookService.ts`).
     - `Home/components/CategorySection.tsx` → gọi `getActiveCategories()` (`services/categoryService.ts`).
     - `Home/components/FeaturedBooks.tsx` → gọi `getPublicBooks({ sortBy: 'price_desc', pageSize: 6 })` (`services/bookService.ts`).
     - `Home/components/NewArrivals.tsx` → gọi `getPublicBooks({ sortBy: 'newest', pageSize: 6 })` (`services/bookService.ts`).
  2. Các request chạy tới:
     - `GET /api/books` → `Controllers/BooksController.cs` (`GetPublicBooks`) → `Services/BookService.cs` (`GetPublicBooksAsync`) → truy vấn `Books` (chỉ sách `Status == "ACTIVE"` và danh mục `IsActive == true`), join `Categories`, `Publishers`, `BookAuthors` + `Authors`, `Inventory` → trả `PagedResultDto<BookListItemDto>`.
     - `GET /api/categories` → `Controllers/CategoriesController.cs` (`GetActiveCategories`) → `Services/CategoryService.cs` (`GetActiveCategoriesAsync`) → truy vấn `Categories` (`IsActive == true`) → trả `CategoryResponseDto[]`.
  3. Các component trên trang chủ render danh mục, đầu sách nổi bật, sách mới phát hành và giá tiền (`formatPriceVnd`).

### 3.2. Duyệt mục lục, tìm kiếm, lọc & sắp xếp sách (`#/books`)
- **Đường đi dữ liệu:**
  1. Người dùng nhập ô tìm kiếm ở `components/layout/Header.tsx` (đổi hash sang `#/books?search=...`) hoặc chọn bộ lọc trên `pages/Books/components/BookFilters.tsx` (danh mục, khoảng giá, sắp xếp, chỉ sách còn hàng).
  2. `frontend/src/pages/Books/index.tsx` gom tham số thành `BookQueryParams` (`types/book.ts`) → gọi `getPublicBooks(params)` trong `services/bookService.ts`.
  3. `GET /api/books?...` → `Controllers/BooksController.cs` → `Services/BookService.cs` (`GetPublicBooksAsync`) → lọc/sắp xếp/phân trang trên `ApplicationDbContext` (`Books`, `Categories`, `Publishers`, `BookAuthors`, `Authors`, `Inventory`).
  4. Kết quả `PagedResultDto<BookListItemDto>` trả về `Books/index.tsx` → truyền xuống `Books/components/BookGrid.tsx` → render từng thẻ `Books/components/BookCard.tsx`.

### 3.3. Xem chi tiết một cuốn sách (`#/books/{id}`)
- **Đường đi dữ liệu:**
  1. `frontend/src/App.tsx` khớp hash `#/books/{id}` và truyền `bookId` vào `frontend/src/pages/BookDetail/index.tsx`.
  2. `BookDetail/index.tsx` gọi `getPublicBookById(id)` trong `services/bookService.ts` → `GET /api/books/{id}`.
  3. `Controllers/BooksController.cs` (`GetPublicBookById`) → `Services/BookService.cs` (`GetPublicBookByIdAsync`) truy vấn `Books` + `Categories` + `Publishers` + `BookAuthors` + `Authors` + `Inventory`.
  4. Backend tính tồn kho khả dụng: `AvailableStock = Math.Max(0, Inventory.QuantityOnHand - Inventory.QuantityReserved)` và trả `BookDetailDto` (`DTOs/Books/BookDetailDto.cs`).
  5. `BookDetail/index.tsx` hiển thị đầy đủ thông tin sách, số lượng tồn khả dụng và bật/tắt nút **Thêm vào giỏ**.

---

## 4. Nhóm 3: Giỏ Hàng (Cart — Chỉ `Customer`)

### 4.1. Thêm sách vào giỏ hàng
- **Kích hoạt:** Bấm **Thêm vào giỏ** từ `pages/BookDetail/index.tsx` hoặc `pages/Books/components/BookCard.tsx`.
- **Đường đi dữ liệu:**
  1. Component UI gọi `addToCart(bookId, quantity)` từ `frontend/src/context/useCart.ts` → xử lý trong `frontend/src/context/CartContext.tsx`.
  2. `CartContext.tsx` kiểm tra quyền `Customer`, chặn bấm trùng (`mutatingRef`, `pendingBookIdsRef`), sau đó gọi `addCartItem({ bookId, quantity })` trong `frontend/src/services/cartService.ts`.
  3. `cartService.ts` lấy CSRF token → gửi `POST /api/cart/items` (`AddCartItemDto`).
  4. `Controllers/CartController.cs` (`AddItem`, policy `RequireCustomer`) đọc `UserId` từ claim → gọi `Services/CartService.cs` (`AddItemAsync`).
  5. `CartService.cs` mở transaction SQL (`ReadCommitted`):
     - Khóa hàng giỏ cha bằng `ExecuteUpdateAsync` (giữ X-lock trên bảng `Carts` theo thứ tự cha → con, tạo mới nếu khách chưa có giỏ).
     - Kiểm tra sách tồn tại, `Status == "ACTIVE"`, danh mục `IsActive == true`, và đối chiếu tồn kho khả dụng trong bảng `Inventory`.
     - Thêm mới hoặc cộng dồn dòng trong bảng `CartItems`, cập nhật `Carts.UpdatedAt`.
     - Trả về `CartDto` mới nhất (`DTOs/Cart/CartDto.cs` + `CartItemDto.cs`).
  6. `CartContext.tsx` nhận `CartDto` → cập nhật `items`, `totalQuantity`, `subtotal` → số lượng `GIỎ [xx]` trên `Header.tsx` cập nhật tức thì.

### 4.2. Xem, tăng/giảm số lượng, xóa từng món & làm trống giỏ (`#/cart`)
- **Đường đi dữ liệu:**
  - **Trang hiển thị:** `pages/Cart/index.tsx` đọc state từ `CartContext.tsx`, truyền từng món cho `pages/Cart/components/CartItem.tsx` và tổng tiền cho `pages/Cart/components/OrderSummary.tsx`.
  - **Các thao tác ghi:**
    | Hành động trên UI | Hàm trong `CartContext.tsx` | Hàm trong `cartService.ts` | API Endpoint & Controller | Service & Bảng DB tác động |
    |---|---|---|---|---|
    | Tăng / giảm số lượng | `updateQuantity(bookId, qty)` | `updateCartItem(bookId, payload)` | `PUT /api/cart/items/{bookId}` (`CartController.UpdateItemQuantity`) | `CartService.UpdateItemQuantityAsync` → khóa `Carts`, kiểm tra `Inventory`, cập nhật `CartItems` |
    | Xóa 1 cuốn sách | `removeFromCart(bookId)` | `removeCartItem(bookId)` | `DELETE /api/cart/items/{bookId}` (`CartController.RemoveItem`) | `CartService.RemoveItemAsync` → khóa `Carts`, xóa dòng trong `CartItems` |
    | Xóa toàn bộ giỏ | `clearCart()` | `clearCart()` | `DELETE /api/cart` (`CartController.ClearCart`) | `CartService.ClearCartAsync` → khóa `Carts`, xóa toàn bộ `CartItems` của user |
  - Mọi thao tác trên đều trả lại `CartDto` mới nhất để đồng bộ `CartContext.tsx` (nếu có `409 Conflict` do tranh chấp tồn kho, `CartContext` tự gọi `refreshCart()`).

---

## 5. Nhóm 4: Đặt Hàng, Thanh Toán VNPAY Mock & Vòng Đời Đơn Hàng (Order)

### 5.1. Mở trang Thanh toán & tải phí vận chuyển động (`#/checkout`)
- **Đường đi dữ liệu:**
  1. Từ `Cart/components/OrderSummary.tsx` bấm **TIẾN HÀNH THANH TOÁN →** chuyển sang `#/checkout`.
  2. `frontend/src/pages/Checkout/index.tsx` đọc danh sách sản phẩm từ `CartContext.tsx` và gọi `getShippingFee()` trong `frontend/src/services/settingsService.ts`.
  3. `GET /api/settings/shipping-fee` → `Controllers/SettingsController.cs` (`GetShippingFee`) → `Services/SettingsService.cs` (`GetShippingFeeAsync`) đọc key `SHIPPING_FEE` trong bảng `SystemSettings` (`Entities/SystemSetting.cs`) → trả `ShippingFeeDto` (`DTOs/Settings/ShippingFeeDto.cs`, chuẩn UTC `'Z'`).
  4. `Checkout/index.tsx` hiển thị `Tạm tính + Phí vận chuyển động = Tổng cộng`.

### 5.2. Đặt hàng (`COD` hoặc `VNPAY`) — Luồng Giao Dịch Trọng Tâm

```mermaid
sequenceDiagram
    autonumber
    participant UI as Checkout/index.tsx
    participant OS_FE as orderService.ts
    participant CTRL as OrdersController.cs
    participant SVC as OrderService.cs
    participant DB as SQL Server (BookstoreDB)
    participant CART as CartContext.tsx

    UI->>OS_FE: checkoutOrder(CheckoutRequestPayload)
    OS_FE->>CTRL: GET /api/auth/csrf-token
    OS_FE->>CTRL: POST /api/orders/checkout (+ Cookie & X-CSRF-TOKEN)
    CTRL->>SVC: CheckoutAsync(userId, CheckoutRequestDto)
    Note over SVC,DB: BeginTransaction (ReadCommitted)
    SVC->>DB: Khóa Carts (X-lock qua ExecuteUpdateAsync) & đọc CartItems
    SVC->>DB: Sắp xếp BookId ASC (tránh deadlock)
    SVC->>DB: Đọc SystemSettings (SHIPPING_FEE)
    SVC->>DB: Kiểm tra Book ACTIVE & AvailableStock >= Quantity
    SVC->>DB: INSERT Orders (COD: CONFIRMED / VNPAY: PENDING_PAYMENT + ExpiresAt UTC +15p)
    SVC->>DB: INSERT OrderItems (snapshot giá & tên sách)
    SVC->>DB: UPDATE Inventory nguyên tử (QuantityReserved += Qty)
    SVC->>DB: INSERT InventoryLogs (Reason = ORDER_RESERVE)
    SVC->>DB: INSERT Payments (và PaymentTransactions + TxnRef nếu VNPAY)
    SVC->>DB: DELETE CartItems của user (ExecuteDeleteAsync)
    Note over SVC,DB: Commit Transaction
    SVC-->>CTRL: OrderDetailDto (DateTimeKind.Utc -> ...Z)
    CTRL-->>OS_FE: 201 Created (OrderDetailDto)
    OS_FE-->>UI: { ok: true, data: order }
    UI->>CART: refreshCart() -> GIỎ [00]
    UI->>UI: Điều hướng sang #/orders/{order.orderId}
```

- **Các file tham gia:**
  - **Frontend:** `pages/Checkout/index.tsx` → `services/orderService.ts` (`checkoutOrder`) + `types/order.ts` → `context/CartContext.tsx` (`refreshCart`).
  - **Backend:** `Controllers/OrdersController.cs` (`Checkout`) → `Services/OrderService.cs` (`CheckoutAsync`) + `Services/OrderExceptions.cs` → `DTOs/Orders/CheckoutRequestDto.cs`, `OrderDetailDto.cs`, `OrderItemDto.cs`, `PaymentSummaryDto.cs` → `Data/ApplicationDbContext.cs` → các bảng `Carts`, `CartItems`, `Books`, `Inventory`, `InventoryLogs`, `SystemSettings`, `Orders`, `OrderItems`, `Payments`, `PaymentTransactions`.

### 5.3. Xem danh sách đơn & chi tiết đơn hàng của khách (`#/orders`, `#/orders/{orderId}`)
- **Danh sách đơn (`#/orders`):**
  1. `frontend/src/pages/Orders/index.tsx` gọi `getMyOrders({ status, page, pageSize })` trong `services/orderService.ts`.
  2. `GET /api/orders/my` → `Controllers/OrdersController.cs` (`GetMyOrders`) → `Services/OrderService.cs` (`GetMyOrdersAsync`):
     - Chỉ lọc đơn theo `Order.UserId == currentUserId`.
     - Chuẩn hóa các mốc thời gian sang UTC (`AsUtc`) và trả `PagedResultDto<OrderSummaryDto>`.
- **Chi tiết đơn (`#/orders/{orderId}`):**
  1. `frontend/src/pages/OrderDetail/index.tsx` gọi `getMyOrderDetail(orderId)` trong `services/orderService.ts`.
  2. `GET /api/orders/{orderId}` → `Controllers/OrdersController.cs` (`GetMyOrderDetail`) → `Services/OrderService.cs` (`GetMyOrderDetailAsync`):
     - Kiểm tra quyền sở hữu (`Order.UserId == currentUserId`).
     - Gọi **Lazy Expiration** (`ExpireOrderIfNeededAsync`): nếu đơn đang `PENDING_PAYMENT` và đã vượt `ExpiresAt`, tự động hủy đơn + hoàn tồn kho ngay trước khi trả dữ liệu.
     - Trả `OrderDetailDto` với đầy đủ mốc thời gian UTC (`...Z`).
  3. `OrderDetail/index.tsx` dùng `parseUtcIsoDate` & `formatDateTimeVi` (`services/orderService.ts`) để hiển thị giờ Việt Nam (`GMT+7`) và chạy đồng hồ đếm ngược 15 phút (`setInterval`).

### 5.4. Mô phỏng thanh toán VNPAY Sandbox (`PAID` / `FAILED`)
- **Kích hoạt:** Trên `pages/OrderDetail/index.tsx` khi đơn là `VNPAY` + `PENDING_PAYMENT` và còn thời hạn.
- **Đường đi dữ liệu:**
  1. Người dùng bấm **MÔ PHỎNG THẤT BẠI (FAILED)** hoặc **MÔ PHỎNG THANH TOÁN THÀNH CÔNG (PAID)**.
  2. `OrderDetail/index.tsx` gọi `submitMockVnpayCallback(orderId, { txnRef, outcome })` trong `services/orderService.ts` → `POST /api/orders/{orderId}/mock-vnpay-callback` (`MockVnpayCallbackDto`).
  3. `Controllers/OrdersController.cs` (`MockVnpayCallback`) → `Services/OrderService.cs` (`MockVnpayCallbackAsync`):
     - Khóa hàng đơn hàng (`Orders` qua `ExecuteUpdateAsync`), kiểm tra quyền sở hữu, kiểm tra chưa quá `ExpiresAt`, đối chiếu đúng `TxnRef` đang `PENDING` mới nhất trong `PaymentTransactions`.
     - **Nhánh `PAID`:**
       - `PaymentTransactions.Status = "SUCCESS"`, ghi `GatewayTransactionNo` & `CompletedAt`.
       - `Payments.Status = "PAID"`, ghi `PaidAt`.
       - `Orders.Status = "CONFIRMED"`, `Orders.PaymentStatus = "PAID"`, `Orders.PaidAt = nowUtc`.
       - (Tồn kho giữ nguyên ở `QuantityReserved`, chỉ trừ thực khi Staff/Admin chuyển sang `SHIPPING`).
     - **Nhánh `FAILED`:**
       - `PaymentTransactions.Status = "FAILED"`, ghi `CompletedAt`.
       - Đơn vẫn giữ `PENDING_PAYMENT` trong hạn `ExpiresAt`.
       - Tạo 1 bản ghi `PaymentTransactions` **mới** (`Status = "PENDING"`) với `TxnRef` mới (`VNP...`) để khách thử thanh toán lại.
  4. Trả `OrderDetailDto` mới về `OrderDetail/index.tsx`:
     - Nếu `FAILED`: hiển thị mã `TxnRef` mới, đồng hồ vẫn chạy.
     - Nếu `PAID`: ẩn khung VNPAY Sandbox, ẩn nút tự hủy đơn, hiển thị thông báo liên hệ cửa hàng nếu cần hoàn tiền.

### 5.5. Khách hàng tự hủy đơn hàng
- **Điều kiện nghiệp vụ:** Chỉ cho phép với đơn chưa giao (`PENDING_PAYMENT` hoặc `CONFIRMED` với `COD`). Đơn `VNPAY` đã `PAID` bị chặn tự hủy.
- **Đường đi dữ liệu:**
  1. `pages/OrderDetail/index.tsx` bấm **HỦY ĐƠN HÀNG** → xác nhận → gọi `cancelMyOrder(orderId)` (`services/orderService.ts`).
  2. `POST /api/orders/{orderId}/cancel` → `Controllers/OrdersController.cs` (`CancelOrder`) → `Services/OrderService.cs` (`CancelOrderAsync`).
  3. Trong Transaction:
     - Khóa `Orders`, xác minh chủ đơn & điều kiện được phép hủy.
     - Khóa `Inventory` theo `BookId ASC`: giảm `QuantityReserved -= Item.Quantity`, ghi `InventoryLogs` (`Reason = "ORDER_RELEASE"`).
     - Cập nhật `Orders.Status = "CANCELLED"`, `Orders.PaymentStatus = "CANCELLED"`, cập nhật `Payments` / `PaymentTransactions` (`CANCELLED`).
  4. Trả `OrderDetailDto` mới về `OrderDetail/index.tsx` cập nhật giao diện ngay lập tức.

### 5.6. Tự động hủy đơn VNPAY quá hạn 15 phút (Background Worker)
- **Đường đi dữ liệu (không cần thao tác từ trình duyệt):**
  1. `backend/BOOKLY.Api/Program.cs` chạy nền `Services/OrderExpirationHostedService.cs` (`BackgroundService`, chu kỳ `PeriodicTimer` 60 giây).
  2. Mỗi chu kỳ, worker tạo DI scope mới và gọi `IOrderService.ExpirePendingOrdersAsync()` trong `Services/OrderService.cs`.
  3. `OrderService.cs` quét các đơn `Status == "PENDING_PAYMENT"` và `ExpiresAt <= DateTime.UtcNow`:
     - Khóa từng đơn + khóa `Inventory` theo `BookId ASC`.
     - Hoàn `QuantityReserved -= Item.Quantity` và ghi `InventoryLogs` (`Reason = "ORDER_RELEASE"`).
     - Chuyển `Orders.Status = "CANCELLED"`, `Orders.PaymentStatus = "EXPIRED"`, `Payments.Status = "EXPIRED"`, `PaymentTransactions.Status = "EXPIRED"`.

---

## 6. Nhóm 5: Quản Trị & Vận Hành (Admin / Staff)

### 6.1. Quản lý Đơn hàng & Xử lý giao hàng (`#/admin/orders` — `Staff` / `Admin`)

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT: Checkout VNPAY (ORDER_RESERVE)
    [*] --> CONFIRMED: Checkout COD (ORDER_RESERVE)
    PENDING_PAYMENT --> CONFIRMED: VNPAY Mock PAID
    PENDING_PAYMENT --> CANCELLED: Tự hủy / Quá 15p / Admin hủy (ORDER_RELEASE)
    CONFIRMED --> PROCESSING: Staff/Admin xác nhận xử lý
    CONFIRMED --> CANCELLED: Khách hủy COD / Admin hủy (ORDER_RELEASE)
    PROCESSING --> SHIPPING: Xuất kho giao (ORDER_CONFIRM)
    PROCESSING --> CANCELLED: Admin hủy (ORDER_RELEASE)
    SHIPPING --> COMPLETED: Giao thành công (COD -> PAID)
    SHIPPING --> CANCELLED: Giao thất bại / Hoàn hàng (RETURN)
```

- **Đường đi dữ liệu:**
  1. **Xem danh sách & lọc đơn:** `pages/AdminOrders/index.tsx` gọi `getAdminOrders(params)` (`services/orderService.ts`) → `GET /api/admin/orders` → `Controllers/AdminOrdersController.cs` (`GetOrders`, policy `RequireStaffOrAdmin`) → `Services/OrderService.cs` (`GetOrdersAsync`) → trả `PagedResultDto<OrderSummaryDto>`.
  2. **Xem chi tiết đơn quản trị:** `AdminOrders/index.tsx` gọi `getAdminOrderDetail(orderId)` → `GET /api/admin/orders/{orderId}` → `AdminOrdersController.GetOrderDetail` → `OrderService.GetOrderDetailAsync` (có chạy `ExpireOrderIfNeededAsync`).
  3. **Cập nhật trạng thái đơn:** `AdminOrders/index.tsx` chọn trạng thái kế tiếp hợp lệ → gọi `updateAdminOrderStatus(orderId, { status, note })` → `PATCH /api/admin/orders/{orderId}/status` (`UpdateOrderStatusDto`) → `AdminOrdersController.UpdateOrderStatus` → `OrderService.UpdateOrderStatusAsync`:
     - Kiểm tra ma trận chuyển trạng thái hợp lệ.
     - Nếu sang `SHIPPING`: cập nhật nguyên tử `Inventory` (`QuantityOnHand -= qty` và `QuantityReserved -= qty`), ghi `InventoryLogs (ORDER_CONFIRM)`.
     - Nếu từ `SHIPPING` sang `COMPLETED` với `COD`: tự đánh dấu `Orders.PaymentStatus = "PAID"`, `Payments.Status = "PAID"`, ghi `PaidAt`.
     - Nếu hủy trước khi `SHIPPING`: hoàn `QuantityReserved -= qty`, ghi `InventoryLogs (ORDER_RELEASE)`.
     - Nếu hủy khi đang `SHIPPING`: hoàn kho thực `QuantityOnHand += qty`, ghi `InventoryLogs (RETURN)`.
     - Trả `OrderDetailDto` mới để `AdminOrders/index.tsx` làm mới bảng và panel chi tiết.

### 6.2. Cấu hình Phí vận chuyển động (`#/admin/settings` — Xem: `Staff`/`Admin`, Sửa: `Admin`)
- **Đường đi dữ liệu:**
  1. **Tải phí hiện tại:** `pages/AdminSettings/index.tsx` → `getAdminShippingFee()` (`services/settingsService.ts`) → `GET /api/admin/settings/shipping-fee` → `Controllers/AdminSettingsController.cs` → `Services/SettingsService.cs` (`GetShippingFeeAsync`) → bảng `SystemSettings`.
  2. **Lưu phí mới:** Admin nhập số tiền (VND) và bấm **Lưu cấu hình** → `updateShippingFee(payload)` (`services/settingsService.ts`) → `PUT /api/admin/settings/shipping-fee` (`UpdateShippingFeeDto`) → `AdminSettingsController.UpdateShippingFee` (policy `RequireAdmin`) → `SettingsService.UpdateShippingFeeAsync` cập nhật `SystemSettings` (`SettingKey = "SHIPPING_FEE"`, `UpdatedByUserId`, `UpdatedAt`).
  3. Ngay sau khi lưu, mọi khách vào `#/checkout` hoặc gọi `POST /api/orders/checkout` sẽ áp dụng ngay mức phí vận chuyển mới.

### 6.3. Quản lý Danh mục (`#/admin/categories` — Chỉ `Admin`)
- **Đường đi dữ liệu:**
  - `pages/AdminCategories/index.tsx` ↔ `services/categoryService.ts` ↔ `Controllers/AdminCategoriesController.cs` (`api/admin/categories`, policy `RequireAdmin`) ↔ `Services/CategoryService.cs` ↔ bảng `Categories`:
    - `GET /api/admin/categories` → `GetAllCategoriesForAdminAsync` (trả `CategoryManagementDto[]`).
    - `POST /api/admin/categories` → `CreateCategoryAsync` (`CreateCategoryDto`, kiểm tra trùng `Slug`).
    - `PUT /api/admin/categories/{id}` → `UpdateCategoryAsync` (`UpdateCategoryDto`).
    - `PATCH /api/admin/categories/{id}/status` → `UpdateCategoryStatusAsync` (`UpdateCategoryStatusDto` — ẩn/hiện danh mục).

### 6.4. Quản lý Sách (`#/admin/books` — `Staff` xem & sửa cơ bản, `Admin` toàn quyền)
- **Đường đi dữ liệu:**
  - `pages/AdminBooks/index.tsx` tải dữ liệu chọn sẵn cho form qua `services/bookService.ts` và `services/categoryService.ts`:
    - `GET /api/authors` → `Controllers/AuthorsController.cs` → bảng `Authors`.
    - `GET /api/publishers` → `Controllers/PublishersController.cs` → bảng `Publishers`.
    - `GET /api/categories` / `GET /api/admin/categories` → bảng `Categories`.
  - Các thao tác CRUD sách đi qua `services/bookService.ts` → `Controllers/AdminBooksController.cs` (`api/admin/books`) → `Services/BookService.cs`:
    | Hành động | Endpoint | Quyền | Service & Bảng DB tác động |
    |---|---|---|---|
    | Danh sách & chi tiết sách quản trị | `GET /api/admin/books`, `GET /api/admin/books/{id}` | Staff, Admin | `BookService.GetAdminBooksAsync` / `GetAdminBookByIdAsync` → `Books`, `Categories`, `Publishers`, `BookAuthors`, `Inventory` |
    | Tạo sách mới | `POST /api/admin/books` (`CreateBookDto`) | Admin | `BookService.CreateBookAsync` → thêm `Books`, `BookAuthors`, tự tạo dòng `Inventory` + `InventoryLogs` nếu có tồn ban đầu |
    | Sửa thông tin cơ bản (mô tả, ảnh...) | `PUT /api/admin/books/{id}/basic` (`UpdateBookBasicDto`) | Staff, Admin | `BookService.UpdateBookBasicAsync` → cập nhật `Books` |
    | Sửa toàn bộ thông tin (giá, ISBN, tác giả...) | `PUT /api/admin/books/{id}` (`UpdateBookDto`) | Admin | `BookService.UpdateBookByAdminAsync` → cập nhật `Books`, `BookAuthors` |
    | Bật/tắt kinh doanh sách | `PATCH /api/admin/books/{id}/status` (`UpdateBookStatusDto`) | Admin | `BookService.UpdateBookStatusAsync` → cập nhật `Books.Status` (`ACTIVE` / `INACTIVE`) |

### 6.5. Quản lý Kho & Lịch sử Biến động Kho (`#/admin/inventory`)
- **Đường đi dữ liệu:**
  - `pages/AdminInventory/index.tsx` ↔ `services/inventoryService.ts` ↔ `Controllers/AdminInventoryController.cs` (`api/admin/inventory`) ↔ `Services/InventoryService.cs` ↔ bảng `Inventory` & `InventoryLogs`:
    | Hành động | Endpoint | Quyền | Xử lý trong `InventoryService.cs` |
    |---|---|---|---|
    | Danh sách tồn kho & trạng thái sắp hết hàng | `GET /api/admin/inventory` | Staff, Admin | `GetInventoryListAsync` → đọc `Inventory` join `Books`, `Categories`, tính `AvailableQuantity` và cảnh báo `LowStockThreshold` |
    | Lịch sử nhập/xuất/điều chỉnh của 1 sách | `GET /api/admin/inventory/{bookId}/logs` | Staff, Admin | `GetInventoryLogsAsync` → đọc `InventoryLogs` join `Users` (`CreatedBy`) |
    | Nhập hàng vào kho | `POST /api/admin/inventory/{bookId}/import` (`ImportInventoryDto`) | Staff, Admin | `ImportInventoryAsync` → cập nhật nguyên tử `Inventory` (`QuantityOnHand += qty`), ghi `InventoryLogs (IMPORT)` |
    | Kiểm kê / điều chỉnh kho | `POST /api/admin/inventory/{bookId}/adjust` (`AdjustInventoryDto`) | Admin | `AdjustInventoryAsync` → cập nhật nguyên tử `Inventory`, đảm bảo `QuantityOnHand mới >= QuantityReserved`, ghi `InventoryLogs (ADJUST)` |
    | Đổi ngưỡng cảnh báo sắp hết hàng | `PATCH /api/admin/inventory/{bookId}/threshold` (`UpdateLowStockThresholdDto`) | Admin | `UpdateLowStockThresholdAsync` → cập nhật `Inventory.LowStockThreshold` |

---

## 7. Bảng Tra Cứu Nhanh: Bảng Cơ Sở Dữ Liệu ↔ File Mã Nguồn

| Bảng SQL Server (`ApplicationDbContext.cs`) | Entity (`backend/BOOKLY.Api/Entities/`) | Backend Service / Controller chính | Frontend Service & Page tương ứng |
|---|---|---|---|
| `Users`, `Roles`, `UserRoles`, `UserClaims`, `RoleClaims`, `UserLogins`, `UserTokens` | `ApplicationUser.cs`, `ApplicationRole.cs` | `AuthController.cs`, `UserRoleService.cs`, `Program.cs` (`OnValidatePrincipal`) | `authService.ts`, `AuthContext.tsx`, `Login/index.tsx`, `Register/index.tsx`, `Header.tsx` |
| `Categories` | `Category.cs` | `CategoriesController.cs`, `AdminCategoriesController.cs`, `CategoryService.cs` | `categoryService.ts`, `Home/components/CategorySection.tsx`, `Books/components/BookFilters.tsx`, `AdminCategories/index.tsx` |
| `Authors`, `Publishers` | `Author.cs`, `Publisher.cs` | `AuthorsController.cs`, `PublishersController.cs`, `BookService.cs` | `bookService.ts`, `AdminBooks/index.tsx` |
| `Books`, `BookAuthors` | `Book.cs`, `BookAuthor.cs` | `BooksController.cs`, `AdminBooksController.cs`, `BookService.cs` | `bookService.ts`, `Home/*`, `Books/*`, `BookDetail/index.tsx`, `AdminBooks/index.tsx` |
| `Inventory`, `InventoryLogs` | `Inventory.cs`, `InventoryLog.cs` | `AdminInventoryController.cs`, `InventoryService.cs`, `OrderService.cs`, `BookService.cs` | `inventoryService.ts`, `AdminInventory/index.tsx` (và tự động cập nhật khi checkout/hủy/giao đơn) |
| `Carts`, `CartItems` | `Cart.cs`, `CartItem.cs` | `CartController.cs`, `CartService.cs`, `OrderService.cs` (xóa khi checkout) | `cartService.ts`, `CartContext.tsx`, `Cart/*`, `Checkout/index.tsx`, `Header.tsx` |
| `Orders`, `OrderItems` | `Order.cs`, `OrderItem.cs` | `OrdersController.cs`, `AdminOrdersController.cs`, `OrderService.cs`, `OrderExpirationHostedService.cs` | `orderService.ts`, `Checkout/index.tsx`, `Orders/index.tsx`, `OrderDetail/index.tsx`, `AdminOrders/index.tsx` |
| `Payments`, `PaymentTransactions` | `Payment.cs`, `PaymentTransaction.cs` | `OrdersController.cs`, `OrderService.cs`, `OrderExpirationHostedService.cs` | `orderService.ts`, `OrderDetail/index.tsx`, `AdminOrders/index.tsx` |
| `SystemSettings` | `SystemSetting.cs` | `SettingsController.cs`, `AdminSettingsController.cs`, `SettingsService.cs`, `OrderService.cs` | `settingsService.ts`, `Checkout/index.tsx`, `AdminSettings/index.tsx` |
