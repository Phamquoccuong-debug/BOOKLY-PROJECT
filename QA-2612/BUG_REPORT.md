# Báo cáo lỗi Bookly · 26/12/2026

Có 4 lỗi tái hiện được và 2 chênh lệch yêu cầu cần xác nhận (BUG-005 và BUG-006). Tất cả đang mở. Mức ưu tiên do QA đề xuất. Ưu tiên xử lý BUG-001 trước khi cho phép đặt đơn thật.

Môi trường là bản QA 0415b0b kèm thay đổi Login cục bộ, Edge 159, SQL Express Bookly_Auto_2612. Đường dẫn mã nguồn bên dưới tính từ frontend/src/pages hoặc backend/BOOKLY.Api/Services, trừ những tệp có tên riêng.

## BUG-001 · Đơn COD cao hơn số tiền khách vừa xác nhận

**Cao · TC123 · Đã tái hiện**

**Tái hiện** — A có 2 S1 giá 100.000 đ mỗi cuốn. Giữ trang giỏ mở. Q tăng giá lên 110.000 đ rồi A chuyển sang thanh toán trong cùng tab và xác nhận COD.

**Kết quả** — Cần thông báo giá mới và hiển thị tổng 240.000 đ trước khi đặt. Giao diện vẫn ghi 220.000 đ. Đơn 16 lưu 240.000 đ, chênh 20.000 đ. Đây là đơn thử chưa thu tiền.

**Phân tích** — Checkout/index.tsx dòng 22, 59 và 159 dùng subtotal của CartContext, khi mở chỉ nạp phí giao. OrderService.cs dòng 119 lấy giá hiện hành từ sách.

**Đề xuất** — Nạp lại giỏ trước khi xác nhận. Máy chủ cần kiểm tra phiên bản báo giá, trả về giá mới để khách xác nhận lại nếu giá vừa thay đổi.

[Ảnh 1](evidence/before-price-submit.png) · [Ảnh 2](evidence/after-price-submit.png) · [Dữ liệu](last.json)

## BUG-002 · Kiểm kê cùng số tồn trả HTTP 500

**Cao · Ngoài bộ 139 · Đã tái hiện**

**Tái hiện** — Đăng nhập Q. Đọc số lượng thực tế S1 và gửi lại đúng số đó qua POST /api/admin/inventory/1/adjust, trường newQuantityOnHand. Lần tái hiện dùng 17.

**Kết quả** — Dự kiến từ chối hợp lệ với 4xx hoặc không thay đổi dữ liệu. Thực tế HTTP 500, log ghi This SqlTransaction has completed. Tái hiện 4 lần với giá trị 5 và 17.

**Phân tích** — InventoryService.cs dòng 267–271 rollback khi chênh lệch bằng 0 rồi ném lỗi. Khối catch dòng 308 rollback lần hai, che mất lỗi nghiệp vụ.

**Đề xuất** — Chỉ rollback một lần. Thêm kiểm thử cho giá trị không đổi và thấp hơn lượng đang giữ. Ảnh là phần phản hồi HTTP được trình bày lại trên trình duyệt, đã bỏ headers.

[Ảnh 1](evidence/inventory-response.png) · [Dữ liệu](extra.json)

## BUG-003 · Giỏ hàng và đăng xuất tràn khỏi màn hình máy tính bảng

**Cao · TC104 · Đã tái hiện**

**Tái hiện** — Đăng nhập A, chọn Kỹ năng ở 768 × 1024 rồi xoay sang 1024 × 768. Quan sát góc phải thanh đầu trang.

**Kết quả** — Hai sách lọc đúng. Chiều rộng tài liệu là 853 và 1109 px, tràn 85 px. Liên kết giỏ có chiều rộng 0 px ở cả hai. Thao tác giỏ trên thanh đầu trang bị ảnh hưởng.

**Phân tích** — Header.tsx và bookory-figma.css dòng 2928–3048. Bố cục thu gọn áp dụng tới 700 px, các mục bên phải co lại quá mức khi đăng nhập.

**Đề xuất** — Cho vùng tìm kiếm co trước nhóm thao tác, đặt kích thước tối thiểu cho giỏ và kiểm tra cả tên dài.

[Ảnh 1](evidence/tablet768.png) · [Ảnh 2](evidence/tablet1024.png) · [Dữ liệu](tablet.json)

## BUG-004 · Tìm không dấu không trả về Đắc Nhân Tâm

**Vừa · TC24 · Đã tái hiện**

**Tái hiện** — Tìm Đắc Nhân Tâm rồi tìm dac nhan tam trên thanh tìm kiếm. Đối chiếu GET /api/books?search=dac%20nhan%20tam.

**Kết quả** — Từ có dấu trả S1. Từ không dấu trả HTTP 200 với danh sách trống và trang báo không tìm thấy. Mong đợi cả hai tìm được S1.

**Phân tích** — BookService.cs dòng 56–60 dùng Contains trên chuỗi gốc. Môi trường SQL thử chưa đối chiếu được dạng bỏ dấu và Đ thành D.

**Đề xuất** — Chuẩn hóa dữ liệu tìm kiếm và truy vấn theo cùng quy tắc tiếng Việt. Thêm test Đ, đ và Unicode tổ hợp.

[Ảnh 1](evidence/ui20.png) · [Ảnh 2](evidence/ui24.png) · [Dữ liệu](api.json)

## BUG-005 · Phí giao không đổi giữa nội thành và ngoại thành

**Vừa · TC56 · Cần xác nhận phạm vi**

**Tái hiện** — Giỏ có 2 S1. Lần lượt nhập Quận 1, Cần Giờ, Quận 1 tại TP.HCM.

**Kết quả** — Theo giả định Excel, tổng phải là 220.000 → 235.000 → 220.000 đ. Cả ba lượt đều 220.000 đ. Cần chủ sản phẩm xác nhận quy tắc phân vùng.

**Phân tích** — Checkout/index.tsx lấy một mức phí. OrderService.cs dòng 68–69 đọc SHIPPING_FEE chung, không nhận địa chỉ khi tính phí.

**Đề xuất** — Nếu cần tính theo vùng, định nghĩa bảng phí và tính lại trên máy chủ khi đổi địa chỉ.

[Ảnh 1](evidence/outer-fee.png) · [Dữ liệu](flows.json)

## BUG-006 · Thiếu trang hồ sơ để kiểm tra thông tin sau đăng nhập

**Vừa · TC01, TC07, TC82 · Cần xác nhận phạm vi**

**Tái hiện** — Đăng ký hợp lệ, nhấn liên kết đăng nhập, đăng nhập và chọn tên khách trên thanh đầu trang.

**Kết quả** — Đăng ký và đăng nhập thành công. Liên kết tên trỏ đến #/orders. Không có màn hình hồ sơ để đối chiếu email, điện thoại như Excel yêu cầu. Tự chuyển trang sau đăng ký không thuộc tiêu chí.

**Phân tích** — Header.tsx trỏ tài khoản khách về đơn hàng. App.tsx chưa có route hồ sơ. API auth/me trả tên và email.

**Đề xuất** — Xác nhận phạm vi hồ sơ. Bổ sung trang và trường cần thiết hoặc điều chỉnh tiêu chí nếu tính năng nằm ngoài đợt phát hành.

[Ảnh 1](evidence/ui1.png) · [Ảnh 2](evidence/ui68.png) · [Dữ liệu](tablet.json)
