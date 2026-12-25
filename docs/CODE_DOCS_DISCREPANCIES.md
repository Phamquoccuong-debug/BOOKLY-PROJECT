# Báo Cáo Chênh Lệch Giữa Mã Nguồn và Tài Liệu (BOOKLY)

Tài liệu này ghi nhận một số điểm **chênh lệch giữa mã nguồn hiện tại và tài liệu** (`docs/WORKFLOW_DATA_FLOW_REPORT.md`, `README.md`) cũng như một vài chi tiết bảo mật / kiểm thử cần chủ dự án xem xét và thống nhất.

---

## 1. Bảo mật CSRF: `AdminCategoriesController` thiếu `[ValidateAntiForgeryToken]`

- **Tài liệu (`docs/WORKFLOW_DATA_FLOW_REPORT.md`, dòng 30):**
  > Trước mỗi request `POST` / `PUT` / `PATCH` / `DELETE`, Frontend gọi `GET /api/auth/csrf-token` để lấy token, gắn vào header `X-CSRF-TOKEN` và gửi kèm cookie `BOOKLY.Antiforgery`.
- **Thực tế trong code:**
  - Frontend `frontend/src/services/categoryService.ts` (`sendMutatingRequest`, dòng 110–137) **đã** lấy và gửi header `X-CSRF-TOKEN`.
  - Backend `backend/BOOKLY.Api/Controllers/AdminCategoriesController.cs` **chưa gắn** `[ValidateAntiForgeryToken]` cho 3 endpoint ghi:
    - `POST /api/admin/categories` (`Create`, dòng 58–59)
    - `PUT /api/admin/categories/{id}` (`Update`, dòng 87–88)
    - `PATCH /api/admin/categories/{id}/status` (`UpdateStatus`, dòng 124–125)
  - Tất cả controller ghi khác (`AuthController`, `CartController`, `OrdersController`, `AdminOrdersController`, `AdminBooksController`, `AdminInventoryController`, `AdminSettingsController`) đều đã có `[ValidateAntiForgeryToken]`.
- **Đề xuất:** Bổ sung `[ValidateAntiForgeryToken]` cho 3 action ghi trong `AdminCategoriesController.cs` để đồng bộ với chuẩn bảo mật toàn hệ thống.

---

## 2. Nghiệp vụ đơn hàng: Không có luồng `SHIPPING → CANCELLED` (hoàn hàng `RETURN`)

- **Tài liệu (`docs/WORKFLOW_DATA_FLOW_REPORT.md`, dòng 258 & 269):**
  - Sơ đồ trạng thái và mô tả có nhánh `SHIPPING --> CANCELLED: Giao thất bại / Hoàn hàng (RETURN)` với xử lý `QuantityOnHand += qty` và ghi `InventoryLogs (RETURN)`.
- **Thực tế trong code (`backend/BOOKLY.Api/Services/OrderService.cs`, dòng 1090–1097):**
  ```csharp
  case OrderStatus.Cancelled:
      if (orderState.OrderStatus != OrderStatus.PendingPayment &&
          orderState.OrderStatus != OrderStatus.Confirmed &&
          orderState.OrderStatus != OrderStatus.Processing)
      {
          throw new OrderConflictException(
              "Chỉ có thể hủy đơn hàng trước khi chuyển sang trạng thái SHIPPING.");
      }
  ```
  - Mã nguồn hiện **chỉ cho phép hủy trước khi sang `SHIPPING`**, chưa có logic `RETURN` để cộng lại `QuantityOnHand`.
- **Đề xuất:** Cập nhật lại sơ đồ/mô tả trong tài liệu cho khớp hành vi hiện tại, **hoặc** lên kế hoạch triển khai riêng luồng hoàn hàng `SHIPPING → CANCELLED` (`RETURN`).

---

## 3. Nghiệp vụ tự hủy đơn COD ở trạng thái `PROCESSING`

- **Tài liệu (`docs/WORKFLOW_DATA_FLOW_REPORT.md`, dòng 222):**
  > Chỉ cho phép với đơn chưa giao (`PENDING_PAYMENT` hoặc `CONFIRMED` với `COD`).
- **Thực tế trong code (`backend/BOOKLY.Api/Services/OrderService.cs`, dòng 507–512):**
  ```csharp
  // COD: Customer may cancel at CONFIRMED or PROCESSING (strictly before SHIPPING).
  if (orderState.OrderStatus != OrderStatus.Confirmed &&
      orderState.OrderStatus != OrderStatus.Processing)
  ```
  - Khách hàng hiện **được phép** tự hủy đơn `COD` cả khi đơn đang ở `PROCESSING` (trước `SHIPPING`).
- **Đề xuất:** Xác nhận quy tắc nghiệp vụ mong muốn; nếu giữ theo code thì bổ sung `PROCESSING` vào tài liệu mục 5.5.

---

## 4. Trạng thái `PaymentTransactions` khi VNPAY Mock thành công & tên trường Entity

- **Tài liệu (`docs/WORKFLOW_DATA_FLOW_REPORT.md`):**
  - Dòng 209: ghi `PaymentTransactions.Status = "SUCCESS"` và `GatewayTransactionNo`.
  - Dòng 275: ghi `SystemSettings` có `SettingKey = "SHIPPING_FEE"` và `UpdatedByUserId`.
- **Thực tế trong code & database:**
  - `OrderService.cs` (dòng 691) đặt `pt.Status = PaymentStatus.Paid` (`"PAID"`), khớp với CHECK constraint `[Status] IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED')` trong `ApplicationDbContext.cs` (dòng 616–617).
  - Entity `PaymentTransaction.cs` (dòng 15) đặt tên thuộc tính là `GatewayTxnNo` (không phải `GatewayTransactionNo`).
  - Entity `SystemSetting.cs` (dòng 8, 11) đặt tên thuộc tính là `Key` và `UpdatedBy` (không phải `SettingKey` và `UpdatedByUserId`).
- **Đề xuất:** Chỉnh lại tên trạng thái và tên trường trong `docs/WORKFLOW_DATA_FLOW_REPORT.md` cho khớp schema/entity thực tế.

---

## 5. Phân quyền các API phụ chưa ghi rõ trong tài liệu

- `GET /api/settings/shipping-fee` (`Controllers/SettingsController.cs`, dòng 13): yêu cầu `[Authorize]` (mọi user đã đăng nhập).
- `GET /api/authors` (`Controllers/AuthorsController.cs`, dòng 15) và `GET /api/publishers` (`Controllers/PublishersController.cs`, dòng 15): yêu cầu policy `RequireStaffOrAdmin`.
- **Đề xuất:** Ghi chú rõ quyền truy cập cho 3 endpoint này trong `docs/WORKFLOW_DATA_FLOW_REPORT.md`.

---

## 6. Trạng thái `README.md` và bộ test tự động

- `README.md` (dòng 26) vẫn ghi `Project Status: Environment Setup`, chưa phản ánh đúng tiến độ hiện tại (đã hoàn thiện auth, catalog, cart, order, VNPAY mock, inventory, settings, UI editorial).
- `backend/BOOKLY.Api.Tests` hiện mới chỉ có smoke test (`SmokeTests.cs`) và test khởi động host (`TestHostStartupTests.cs`), chưa có unit/integration test cho các luồng nghiệp vụ trọng tâm (checkout, concurrency kho, hủy đơn, VNPAY mock callback, RBAC/CSRF).

---

*Ghi chú: Báo cáo này chỉ bổ sung tài liệu để rà soát trước khi chỉnh sửa code hay cập nhật tài liệu gốc.*
