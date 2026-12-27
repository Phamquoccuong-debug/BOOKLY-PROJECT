# BOOKLY — Hệ Thống Hiệu Sách Trực Tuyến

Ứng dụng web thương mại điện tử bán sách xây dựng theo kiến trúc **Client–Server Modular Monolith** (React + TypeScript + Vite ở Frontend và ASP.NET Core 10 + Entity Framework Core + SQL Server ở Backend).

---

## 1. Công nghệ sử dụng

| Tầng | Công nghệ chính |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Oxlint, Playwright (Edge smoke test) |
| **Backend** | ASP.NET Core 10 Web API, C#, ASP.NET Core Identity, Entity Framework Core 10.0.16, Swagger/OpenAPI (XML Docs) |
| **Database** | Microsoft SQL Server (`BookstoreDB`, EF Core Code-First Migrations) |
| **Bảo mật** | HttpOnly Cookie (`BOOKLY.Auth`), kiểm tra `Status` + `SecurityStamp` theo thời gian thực, RBAC 3 vai trò (`Customer` / `Staff` / `Admin`), Antiforgery (`X-CSRF-TOKEN`) trên toàn bộ API ghi, CORS cấu hình qua `appsettings` |

---

## 2. Các chức năng chính đã triển khai

### Khách hàng (Storefront & Account)
- **Khám phá & Tìm kiếm sách:** Trang chủ (banner Hero động), lọc theo danh mục, tìm kiếm theo tên/tác giả/ISBN, sắp xếp mới nhất / giá / bán chạy (`best_selling`), xem chi tiết sách, **đọc thử 1–5 trang mẫu** (ảnh trang sách hoặc trích đoạn văn bản) và tồn kho khả dụng theo thời gian thực (`QuantityOnHand - QuantityReserved`).
- **Tài khoản & Sổ địa chỉ (`#/account`, `#/addresses`):** Đăng ký, đăng nhập, cập nhật hồ sơ, đổi mật khẩu, quản lý nhiều địa chỉ giao hàng (luôn duy trì đúng 1 địa chỉ mặc định).
- **Sách yêu thích (`#/favorites`):** Lưu/bỏ thích đồng bộ theo tài khoản.
- **Giỏ hàng tích chọn & Voucher (`#/cart`, `#/checkout`, `#/offers`):** Tích chọn từng sản phẩm trong giỏ để đặt mua, kiểm tra và áp mã giảm giá (`FIXED` / `PERCENT`), tính phí vận chuyển động từ `SystemSettings`.
- **Đặt hàng COD & VNPAY Mock Sandbox (`#/orders`, `#/orders/{id}`):**
  - Tự động giữ tồn kho (`ORDER_RESERVE`) khi đặt và trừ kho thực (`ORDER_CONFIRM`) khi giao (`SHIPPING`).
  - Đơn VNPAY giữ hàng 15 phút với đồng hồ đếm ngược UTC chuẩn, hỗ trợ mô phỏng `FAILED` (tự cấp `TxnRef` mới) và `PAID`, cùng tác vụ nền `OrderExpirationHostedService` tự hủy đơn quá hạn và hoàn tồn kho + lượt voucher.
  - Khách hàng tự hủy đơn trước khi sang `SHIPPING` (chặn tự hủy với đơn VNPAY đã `PAID`).
- **Đánh giá sách đã mua:** Chỉ khách có đơn `COMPLETED` & `PAID` mới được tạo/sửa/xóa đánh giá 1–5 sao.

### Quản trị & Vận hành (`Staff` / `Admin`)
- **Tổng quan Doanh thu & Sách bán chạy** (`#/admin/dashboard` — `Staff` / `Admin`)
- **Quản lý Danh mục** (`#/admin/categories` — `Admin`)
- **Quản lý Sách** (`#/admin/books` — `Staff` sửa cơ bản, `Admin` toàn quyền, hỗ trợ gợi ý/tự tạo Tác giả & NXB, tải ảnh bìa trực tiếp và biên tập 1–5 trang đọc thử)
- **Quản lý Banner Hero** (`#/admin/banners` — `Admin` tải ảnh, chỉnh tiêu đề/CTA, bật/tắt & sắp xếp slide đầu trang chủ)
- **Quản lý Kho & Lịch sử kho** (`#/admin/inventory` — nhập kho `IMPORT`, kiểm kê `ADJUST`, ngưỡng cảnh báo sắp hết hàng, theo dõi `QuantityOnHandChange` & `QuantityReservedChange`)
- **Quản lý Đơn hàng** (`#/admin/orders` — chuyển trạng thái theo máy trạng thái `CONFIRMED → PROCESSING → SHIPPING → COMPLETED` hoặc hủy trước `SHIPPING`)
- **Quản lý Mã ưu đãi** (`#/admin/promotions` — `Admin`)
- **Cấu hình Phí vận chuyển động** (`#/admin/settings` — `Staff` xem, `Admin` cập nhật)
- **Quản lý Tài khoản & Phân quyền** (`#/admin/users` — `Admin` xem danh sách tài khoản, đổi vai trò `Customer`/`Staff`/`Admin` và khóa/mở khóa tài khoản)

---

## 3. Hướng dẫn cài đặt & chạy cục bộ

### Yêu cầu môi trường
- [.NET 10 SDK](https://dotnet.microsoft.com/)
- Node.js 20+ & npm
- Microsoft SQL Server (local instance)

### Bước 1: Cấu hình Database & chạy Migration
1. Kiểm tra chuỗi kết nối `ConnectionStrings:DefaultConnection` trong `backend/BOOKLY.Api/appsettings.Development.json`.
2. Áp toàn bộ migration EF Core để tạo/cập nhật schema `BookstoreDB`:
   ```powershell
   dotnet ef database update --project backend/BOOKLY.Api/BOOKLY.Api.csproj
   ```
3. Khi khởi chạy ở môi trường `Development`, `DbSeeder` sẽ tự động kiểm tra và khởi tạo idempotent nếu chưa có:
   - 3 vai trò Identity (`Customer`, `Staff`, `Admin`)
   - Cấu hình `SHIPPING_FEE = 30000` trong `SystemSettings`
   - Tài khoản Admin khởi tạo (`admin@bookly.local` / `Admin123!`) **chỉ khi** database chưa có tài khoản Admin nào.

### Bước 2: Chạy Backend API
```powershell
dotnet run --project backend/BOOKLY.Api/BOOKLY.Api.csproj --urls http://localhost:5000
```
- Swagger UI (Development): `http://localhost:5000/swagger`
- Health check: `http://localhost:5000/api/health` và `http://localhost:5000/api/health/database`

### Bước 3: Chạy Frontend SPA
```powershell
cd frontend
npm ci
npm run dev -- --port 5173
```
- Truy cập ứng dụng tại: `http://localhost:5173` (cấu hình API mặc định trong `frontend/src/config/api.ts` là `http://localhost:5000`, có thể đổi qua biến môi trường `VITE_API_BASE_URL`).

### Bước 4: Cấu hình lưu trữ ảnh khi Deploy lên Cloud Server
Hệ thống dùng chung giao diện `IFileStorageService` cho ảnh bìa sách (`books`), ảnh trang đọc thử (`previews`) và ảnh Banner (`banners`), chuyển đổi bằng cấu hình `Storage:Provider`:
- **Mặc định khi dev (`Storage:Provider = "Local"`):** Lưu vào `backend/BOOKLY.Api/wwwroot/uploads/{folder}/` (hoặc thư mục tùy chỉnh `Storage:LocalPath`) và phục vụ tại `/uploads/...`.
- **Khuyên dùng khi deploy Cloud Server (`Storage:Provider = "Cloudinary"`):** Thiết lập các biến môi trường sau trên server (không commit secret vào Git):
  ```bash
  Storage__Provider=Cloudinary
  Storage__Cloudinary__CloudName=<ten-cloud>
  Storage__Cloudinary__ApiKey=<api-key>
  Storage__Cloudinary__ApiSecret=<api-secret>
  Storage__Cloudinary__BaseFolder=bookly
  ```

---

## 4. Kiểm thử & Chất lượng mã nguồn

```powershell
# 1. Kiểm thử Backend (Unit + Integration Host + P0/DbSeeder tests)
dotnet test backend/BOOKLY.Api.Tests/BOOKLY.Api.Tests.csproj

# 2. Kiểm tra build Release Backend
dotnet build backend/BOOKLY.Api/BOOKLY.Api.csproj -c Release

# 3. Kiểm tra Lint & TypeScript/Vite Build Frontend
npm --prefix frontend run lint
npm --prefix frontend run build

# 4. Chạy 12 bài smoke test giao diện (Playwright + Edge, không ghi DB)
npm --prefix frontend run test:storefront
```

---

## 5. Tài liệu dự án
- [Hướng Dẫn Deploy Lên Cloud Server (Docker + Nginx + HTTPS + Cloudinary)](docs/DEPLOY_CLOUD_SERVER.md)
- [Báo cáo Workflow & Luồng Dữ Liệu](docs/WORKFLOW_DATA_FLOW_REPORT.md)
- [Báo cáo Đối Chiếu Mã Nguồn & Tài Liệu](docs/CODE_DOCS_DISCREPANCIES.md)
- [Tài liệu Tích Hợp Giao Diện Bookory](frontend/BOOKORY_UI_PORT.md)
