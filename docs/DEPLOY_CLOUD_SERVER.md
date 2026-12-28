# Hướng Dẫn Deploy BooKory Lên Cloud Server (Docker + Nginx + HTTPS + Cloudinary)

Tài liệu này hướng dẫn triển khai trọn bộ **BooKory** (Frontend SPA + Nginx Reverse Proxy + ASP.NET Core 10 API + SQL Server 2022) lên một máy chủ Linux (Ubuntu 22.04 / 24.04, khuyến nghị RAM ≥ 2–4 GB).

---

## 1. Kiến trúc triển khai trên Cloud Server

- **Nginx (`frontend`)** chạy cổng `80` (hoặc sau Caddy/Nginx SSL cổng `443` trên host):
  - Phục vụ file tĩnh React SPA (`/usr/share/nginx/html`).
  - Reverse proxy `/api/*` và `/uploads/*` nội bộ sang `http://backend:5000`.
  - Vì Frontend và Backend chạy **chung domain**, cookie `BOOKLY.Auth` (`HttpOnly`, `SameSite=Lax`) và `BOOKLY.Antiforgery` hoạt động ổn định mà không gặp lỗi cross-site cookie.
- **ASP.NET Core (`backend`)**:
  - Đã bật `UseForwardedHeaders` (`X-Forwarded-For`, `X-Forwarded-Proto`), Security Headers, Rate Limiting cho đăng nhập/đăng ký/upload ảnh và tự chạy EF Core Migration (`Database__AutoMigrate=true`).
- **Lưu trữ ảnh (`Storage:Provider`)**:
  - **Khuyên dùng `Cloudinary`**: ảnh bìa sách, trang đọc thử và banner được tải thẳng lên Cloudinary CDN, không tốn ổ cứng VPS và không mất ảnh khi rebuild server.
  - **Dự phòng `Local`**: nếu chưa cấu hình Cloudinary, đặt `STORAGE_PROVIDER=Local` để lưu ảnh vào Docker volume bền vững `uploads_data`.

---

## 2. Chuẩn bị trên Cloud Server (Ubuntu)

```bash
# 1. Cài Docker Engine & Docker Compose plugin
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER
newgrp docker

# 2. Clone mã nguồn dự án
git clone https://github.com/Phamquoccuong-debug/BOOKLY-PROJECT.git
cd BOOKLY-PROJECT
```

---

## 3. Tạo file cấu hình `.env`

```bash
cp .env.example .env
nano .env
```

Điền các giá trị quan trọng:
- `MSSQL_SA_PASSWORD`: mật khẩu mạnh (chữ hoa, chữ thường, số, ký tự đặc biệt).
- `APP_ORIGIN`: tên miền thực tế của bạn (ví dụ `https://bookory.example.com`).
- `STORAGE_PROVIDER=Cloudinary` cùng `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` lấy từ trang quản trị Cloudinary.
- `EMAIL_PROVIDER=Smtp`, `EMAIL_HOST=smtp.gmail.com`, `EMAIL_PORT=587`, `EMAIL_USERNAME=<gmail-cua-ban>`, `EMAIL_PASSWORD=<App Password 16 ký tự từ Google Account → Security → App Passwords>` để gửi mã OTP 6 chữ số thật cho Đăng ký & Quên mật khẩu.
- `SEED_DEMO_ADMIN=true` cho **lần khởi chạy đầu tiên** nếu database mới hoàn toàn (sau khi đăng nhập và đổi mật khẩu hoặc tạo tài khoản Admin riêng, đổi lại `SEED_DEMO_ADMIN=false`).

---

## 4. Khởi chạy hệ thống

```bash
docker compose up -d --build
```

Kiểm tra trạng thái các container & log migration:
```bash
docker compose ps
docker compose logs -f backend
```

Kiểm tra nhanh health endpoint:
```bash
curl -i http://localhost/api/health
curl -i http://localhost/api/health/database
```

---

## 5. Bật HTTPS (SSL miễn phí bằng Caddy hoặc Nginx + Certbot)

> **Lưu ý quan trọng:** Ở môi trường `Production`, cookie đăng nhập `BOOKLY.Auth` đặt `SecurePolicy = Always` nên trình duyệt **bắt buộc truy cập qua `https://`** mới lưu phiên đăng nhập.

Cách nhanh nhất với **Caddy** (tự cấp & tự gia hạn chứng chỉ Let's Encrypt):
1. Trong `.env`, đặt `WEB_PORT=8080` rồi chạy `docker compose up -d`.
2. Cài Caddy trên host và cấu hình `/etc/caddy/Caddyfile`:
   ```caddy
   bookory.example.com {
       reverse_proxy 127.0.0.1:8080
   }
   ```
3. Khởi động lại Caddy: `sudo systemctl reload caddy`.
4. Truy cập `https://bookory.example.com` — toàn bộ đăng nhập, giỏ hàng, đọc thử sách, upload ảnh và Admin Dashboard sẽ hoạt động qua HTTPS hoàn chỉnh.
