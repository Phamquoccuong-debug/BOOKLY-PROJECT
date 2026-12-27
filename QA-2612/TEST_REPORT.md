# Bookly · Báo cáo kiểm thử ngày 26/12/2026

**Khuyến nghị tạm hoãn nghiệm thu.** Trên đơn COD số 16, giao diện báo 220.000 đ trước khi xác nhận nhưng đơn được tạo với 240.000 đ. Chưa phát sinh thu tiền. Cần kiểm tra lại giá và yêu cầu khách xác nhận khi có thay đổi. Xem [ảnh trước](evidence/before-price-submit.png), [ảnh sau](evidence/after-price-submit.png) và [6 vấn đề cần xử lý](BUG_REPORT.md).

## Kết quả theo TestCase_139.xlsx

Phạm vi | Đạt | Không đạt | Một phần | Chưa chạy | Tổng
---|---:|---:|---:|---:|---:
Toàn bộ | 68 | 7 | 12 | 52 | 139
Ưu tiên cao | 37 | 4 | 6 | 24 | 71

Đã thực hiện ít nhất một bước cho 87 ca. “Đạt” áp dụng cho kết quả nghiệp vụ quan sát được ở lớp UI hoặc API ghi trong bảng. Các ca API không chứng minh mọi thao tác giao diện. “Một phần” là ca thiếu ít nhất một điều kiện hoặc kiểm chứng. “Chưa chạy” gồm cả chức năng chưa triển khai và dữ liệu chưa có. Không tính hai nhóm này vào số đạt.

Bảy ca không đạt theo Excel gồm TC01, TC07, TC24, TC56, TC82, TC104 và TC123. TC01, TC07 và TC82 cùng thiếu màn hình hồ sơ. TC56 phụ thuộc chính sách phí vận chuyển. Lỗi kiểm kê 500 phát hiện ngoài danh sách. Cần xác nhận phạm vi hồ sơ và phí theo vùng trước khi chốt tiêu chí nghiệm thu.

## Môi trường và cách khởi chạy

- Bản sao [project](project/) từ 0415b0b, bao gồm thay đổi cục bộ tại Login và login-books.png. Thư mục docs chứa mô tả luồng và chênh lệch đặc tả. Frontend dùng React 19, TypeScript 7, Tailwind 4, Vite 8, điều hướng bằng hash. Các trang ở src/pages, trạng thái phiên và giỏ ở src/context, gọi API qua src/services.
- Backend ASP.NET Core .NET 10 dùng Controllers, DTOs, Services, EF Core và Identity cookie. ApplicationDbContext quản lý SQL Server Express. Bản QA chỉ tùy chỉnh chuỗi kết nối, CORS và khởi tạo dữ liệu trong Program.cs. Dùng EnsureCreated vì migration baseline giả định có sẵn schema. SQL QA có thể khác các ràng buộc của hệ thống triển khai.
- Database Bookly_Auto_2612 trên .\SQLEXPRESS. S1–S3, hai khách A/B, quản trị Q và D1–D3. Đã bổ sung lượng giữ kho cho D1 trong database QA trước khi kiểm tra giao hàng. COD khởi đầu CONFIRMED. Tồn khả dụng bằng tồn thực tế trừ phần giữ. Đã đưa S1 về giá 100.000 đ, khả dụng 5, giỏ A có 2 S1. Lịch sử chạy thử được giữ lại.
- Đã chạy npm ci theo lockfile với kho chứng chỉ Windows trong tiến trình cài đặt, npm run build, dotnet build và dotnet test. Mở [website QA](http://127.0.0.1:5175/) hoặc [Swagger QA](http://127.0.0.1:5015/swagger). Khi cần khởi động lại, chạy **Start-QA.cmd** trong thư mục này. Lệnh dùng bản đã biên dịch và giữ dữ liệu. Các script đo có thay đổi trạng thái và dùng ID phiên này, không chạy lại nguyên bộ trên dữ liệu đã dùng.
- Playwright 1.66.1 chạy trình duyệt thật dạng headless trên Windows. Chrome 159.0.8154.113 và Edge 159.0.4402.78 đều đăng nhập, tìm S1 và thêm một bản 100.000 đ. Kiểm thử chính dùng Edge. Kích thước di động được mô phỏng trên desktop. Chưa kiểm tra Firefox và Safari. Không dùng thẻ, email hoặc cổng thanh toán thật.

## Đo kiểm và chẩn đoán

- [Build frontend](build.log) thành công. [Hai bài .NET](dotnet.log) và [10 bài storefront dùng mock](smoke.log) đạt. Không cộng các kết quả này vào bảng 139 ca.
- [Đơn COD](evidence/cod-after.png) khớp địa chỉ A, 2 S1 và 20.000 đ phí giao. Gửi ba yêu cầu đặt cùng lúc tạo đúng một đơn. Khi hai người mua bản cuối, một yêu cầu thành công và một bị từ chối 409. [Dữ liệu API](api.json).
- Thanh toán VNPAY mô phỏng. Đơn 6 có một giao dịch FAILED và một PAID 220.000 đ sau thử lại, callback lặp không ghi thu lần hai. Đơn 7 có một PAID. Đơn 8 CANCELLED. TC127 rút ngắn hạn của đơn QA 14 trực tiếp trong SQL, worker thật chuyển sang EXPIRED và trả tồn. TC112 giả lập mất phản hồi bằng Playwright sau khi máy chủ trả 201, lịch sử tăng đúng một đơn. [Kết quả](last.json) · [Ảnh mất phản hồi](evidence/lost-response.png).
- [TC106](extra.json) đo 5 lượt mỗi trang, tắt cache, đơn vị ms. Trang chủ 404, 376, 336, 356, 580. S1 336, 312, 312, 440, 352. Trung vị 376 và 336, dưới 2.500 ms. Đây là số liệu localhost với bộ sách nhỏ và không có ảnh bìa S1.
- [TC107](load.json) tăng lên 50 người dùng ảo trong 60 giây, giữ 5 phút, nghỉ 3 giây giữa các yêu cầu. GET HTML trang chủ, API tìm Nhân và API chi tiết S1 mỗi loại 1.660 lần. Tổng 4.980, p95 14 ms, 0 lỗi. Đo HTTP, không tải toàn bộ tài nguyên trình duyệt. Cùng máy với các phép thử khác.
- [Console và network lượt UI chính](network.json) ghi 5 lỗi tải tài nguyên do 401 khi chưa đăng nhập hoặc sai thông tin và 409 khi trùng email. Không có pageerror. 7 request ERR_ABORTED khi điều hướng hoặc tải lại. [Vite](web.err) ghi lỗi mạng có chủ đích ở TC112. [Server](server-summary.txt) ghi 4 lỗi rollback, cảnh báo EF Core 20504 và một truy vấn danh sách sách bị hủy. Chưa đủ dữ kiện kết luận truy vấn bị hủy là lỗi sản phẩm.
- [Lượt API đầu](requests-first.json) có các bước phụ thuộc kho bị sai tiền điều kiện. [Lượt chạy lại](requests.json) dùng tồn khả dụng và giữ chỗ chính xác. Kết quả cuối dùng lần chạy lại. Ảnh và dữ liệu trung gian có thể chứa các lần thử sai bộ chọn Playwright. File Excel gốc không bị ghi đè.

## Danh sách chi tiết

[Dữ liệu và các bước gốc của 139 ca](cases.json) · [Bằng chứng UI](evidence/) · [Báo cáo lỗi](BUG_REPORT.md)

TC | Nhóm | Trường hợp | Ưu tiên | Mong đợi | Kết quả | Quan sát / lý do | Bằng chứng
---|---|---|---|---|---|---|---
TC01 | Đăng ký | Đăng ký hợp lệ | Cao | Báo thành công, vào được hồ sơ Nguyễn An và thấy đúng email. | Không đạt | Đăng ký và đăng nhập được, thiếu hồ sơ. BUG-006 | [UI](evidence/ui1.png) [Lỗi](BUG_REPORT.md)
TC02 | Đăng ký | Email đã có | Vừa | Báo email đã dùng, tài khoản A giữ nguyên. | Đạt | 409, tài khoản A đăng nhập lại được | [UI](evidence/ui2.png)
TC03 | Đăng ký | Sai định dạng email | Vừa | Chặn lần gửi đầu, lỗi email biến mất sau khi sửa và kiểm tra lại. | Đạt | Cảnh báo định dạng biến mất sau sửa | [UI](evidence/ui3.png)
TC04 | Đăng ký | Thiếu trường bắt buộc | Vừa | Đánh dấu đúng từng trường thiếu, không tạo tài khoản. | Đạt | Thử bỏ trống lần lượt 4 ô | [UI](evidence/ui4.png) [Bổ sung](verify.json)
TC05 | Đăng ký | Mật khẩu quá ngắn | Vừa | Từ chối 7 ký tự, chấp nhận 8 ký tự khi các trường khác hợp lệ. | Đạt | 7 ký tự bị từ chối, 8 ký tự thành công | [UI](evidence/ui5.png) [API](api.json) [Bổ sung](verify.json)
TC06 | Đăng ký | Xác nhận sai | Vừa | Báo không khớp tại ô xác nhận, chưa tạo tài khoản. | Đạt | Báo xác nhận không khớp | [UI](evidence/ui6.png)
TC07 | Đăng nhập | Đăng nhập hợp lệ | Cao | Hiển thị hồ sơ A, phiên vẫn hoạt động. | Không đạt | Phiên còn sau tải lại, thiếu hồ sơ. BUG-006 | [UI](evidence/ui7.png) [Lỗi](BUG_REPORT.md)
TC08 | Đăng nhập | Sai mật khẩu | Vừa | Báo thông tin không đúng, yêu cầu đăng nhập khi mở Hồ sơ. | Một phần | 401, không có phiên. Không có trang hồ sơ | [UI](evidence/ui8.png)
TC09 | Đăng nhập | Tài khoản không tồn tại | Vừa | Báo đăng nhập thất bại, vẫn hiển thị nút Đăng nhập. | Đạt | Email không tồn tại, không tạo phiên | [UI](evidence/ui9.png)
TC10 | Đăng nhập | Thiếu thông tin đăng nhập | Vừa | Báo đúng các ô bắt buộc ở từng lượt, không tạo phiên. | Đạt | Lần lượt thiếu email, mật khẩu, cả hai. Số lỗi 1, 1, 2 | [UI](evidence/ui10.png) [Bổ sung](verify.json)
TC11 | Đăng nhập | Quên mật khẩu | Cao | Thư đến đúng A, mật khẩu cũ bị từ chối, mật khẩu mới đăng nhập được. | Chưa chạy | Chưa có luồng đặt lại mật khẩu và hộp thư thử | 
TC12 | Đăng nhập | Đăng xuất | Cao | Hiện Đăng nhập, không còn truy cập được hồ sơ A. | Một phần | Đã thoát, auth/me trả 401. Không có trang hồ sơ | [UI](evidence/ui12.png) [API](api.json)
TC13 | Đăng nhập | Tài khoản bị khóa | Cao | Không tạo phiên, không hiển thị đơn của B. | Chưa chạy | Chưa chuẩn bị tài khoản khóa riêng | 
TC14 | Trang chủ | Hiển thị trang chủ | Vừa | Logo, tìm kiếm, danh mục, banner, sách và chân trang hiển thị đủ, không vỡ ảnh. | Đạt | Logo, tìm kiếm, banner, sách và footer hiện. Dữ liệu S1–S3 không có ảnh bìa riêng | [UI](evidence/ui14.png)
TC15 | Trang chủ | Chọn danh mục | Vừa | Tiêu đề đúng, có S1 và S3, không có S2. | Đạt | Kỹ năng chỉ có S1 và S3 | [UI](evidence/ui15.png) [API](api.json)
TC16 | Trang chủ | Sách bán chạy | Vừa | Thứ tự S2, S1, S3 theo số bản đã bán. | Chưa chạy | Chưa dựng dữ liệu bán chạy | 
TC17 | Trang chủ | Sách mới | Vừa | S3 đứng đầu, tiếp theo là S2 rồi S1. | Đạt | S3, S2, S1 trước và sau tải lại | [API](api.json) [Bổ sung](verify.json)
TC18 | Trang chủ | Liên kết banner | Vừa | Mở đúng trang khuyến mãi Hè, không gặp lỗi trang. | Chưa chạy | Thiếu banner chiến dịch Hè | 
TC19 | Trang chủ | Phân trang | Vừa | Trang đầu có 01–20, trang sau chỉ có 21, không lặp hoặc thiếu sách. | Chưa chạy | Chưa dựng 21 sách theo mẫu | 
TC20 | Tìm kiếm | Tên đầy đủ | Vừa | Chỉ có S1, chi tiết đúng tên đã nhập. | Đạt | S1 duy nhất, mở đúng chi tiết | [UI](evidence/ui20.png) [API](api.json)
TC21 | Tìm kiếm | Một phần tên | Vừa | Có S1, loại S2 và S3. | Đạt | Nhân → S1 | [UI](evidence/ui21.png) [API](api.json)
TC22 | Tìm kiếm | Tìm theo tác giả | Vừa | Có S1 và S3, cả hai ghi Dale Carnegie, không có S2. | Đạt | Dale Carnegie → S3 và S1 | [UI](evidence/ui22.png) [API](api.json)
TC23 | Tìm kiếm | Không có kết quả | Vừa | Báo không tìm thấy, không giữ kết quả S1 cũ. | Đạt | Không còn kết quả cũ | [UI](evidence/ui23.png) [API](api.json)
TC24 | Tìm kiếm | Từ khóa không dấu | Vừa | Cả hai lượt đều tìm thấy S1. | Không đạt | 0 kết quả khi bỏ dấu. BUG-004 | [UI](evidence/ui24.png) [API](api.json) [Lỗi](BUG_REPORT.md)
TC25 | Tìm kiếm | Ký tự đặc biệt | Vừa | Không có lỗi máy chủ hoặc trang trắng, lượt sau tìm được S1. | Đạt | Không lỗi, tìm lại được S1 | [UI](evidence/ui25.png) [API](api.json)
TC26 | Tìm kiếm | Khoảng giá | Vừa | Có S2 và S1 tại hai biên, loại S3. | Chưa chạy | Chỉ có các khoảng giá cố định | 
TC27 | Tìm kiếm | Nhà xuất bản | Vừa | Chỉ có S2, trường nhà xuất bản ghi Trẻ. | Chưa chạy | Không có lọc NXB trên trang danh sách | 
TC28 | Tìm kiếm | Giá tăng dần | Vừa | S2, S1, S3 tương ứng 80.000, 100.000, 150.000. | Đạt | 80.000 → 100.000 → 150.000 | [API](api.json)
TC29 | Tìm kiếm | Giá giảm dần | Vừa | S3, S1, S2 tương ứng 150.000, 100.000, 80.000. | Đạt | 150.000 → 100.000 → 80.000 | [API](api.json)
TC30 | Tìm kiếm | Kết hợp bộ lọc | Vừa | Ban đầu chỉ có S1, sau khi bỏ giá có S1 và S3. | Chưa chạy | Không nhập được khoảng giá tùy chọn | 
TC31 | Chi tiết sách | Mở chi tiết | Vừa | Trang chi tiết S1 hiện Đắc Nhân Tâm và 100.000 đ. | Đạt | Đắc Nhân Tâm, 100.000 đ | [UI](evidence/ui31.png)
TC32 | Chi tiết sách | Thông tin sách | Vừa | Tên, ISBN, tác giả, NXB, giá và mô tả trùng bản gốc. | Đạt | Khớp ISBN, tên, tác giả, NXB, mô tả và giá | [UI](evidence/ui32.png) [API](api.json)
TC33 | Chi tiết sách | Thư viện ảnh | Vừa | Ảnh lớn đúng mặt bìa đã chọn, không méo hoặc mất ảnh. | Chưa chạy | Chưa có thư viện ảnh mẫu | 
TC34 | Chi tiết sách | Giá khuyến mãi | Vừa | Hiện giá gốc 100.000, giá bán và đơn giá giỏ đều 80.000. | Chưa chạy | Chưa có khuyến mãi sách | 
TC35 | Chi tiết sách | Sách hết hàng | Cao | Có nhãn hết hàng, không thể thêm hoặc mua S1. | Đạt | S1 hết hàng, thêm bị từ chối 409 | [Đo](flows.json)
TC36 | Chi tiết sách | Sách liên quan | Vừa | Có S3, loại S1 và S2, nhấn S3 mở đúng chi tiết. | Đạt | Liên quan chỉ S3, mở đúng trang | [UI](evidence/ui36.png)
TC37 | Giỏ hàng | Thêm vào giỏ | Cao | Báo thêm thành công, một dòng S1 số lượng 2, thành tiền 200.000. | Một phần | API 2 S1. UI đã thử thêm 1 bản | [API](api.json)
TC38 | Giỏ hàng | Thêm trùng sách | Cao | Chỉ một dòng S1, số lượng 3, tổng 300.000. | Đạt | 1 dòng, 3 bản, 300.000 đ | [API](api.json)
TC39 | Giỏ hàng | Nhiều loại sách | Cao | Hai dòng, ba bản, tổng 260.000. | Đạt | 2 dòng, 3 bản, 260.000 đ | [API](api.json)
TC40 | Giỏ hàng | Tăng số lượng | Cao | Số lượng 3, thành tiền và tổng cùng bằng 300.000. | Đạt | 3 bản, 300.000 đ | [API](api.json)
TC41 | Giỏ hàng | Giảm số lượng | Cao | Còn 1 S1, tổng 100.000. | Đạt | 1 bản, 100.000 đ | [API](api.json)
TC42 | Giỏ hàng | Số lượng âm | Cao | Không lưu giá trị âm, sau tải lại còn 1 bản giá 100.000. | Đạt | Từ chối âm, giữ 1 bản | [API](api.json)
TC43 | Giỏ hàng | Vượt tồn kho | Cao | Chấp nhận 5, cảnh báo khi nhập 6, không thể đặt 6 bản. | Đạt | 5 hợp lệ, 6 bị chặn | [API](api.json)
TC44 | Giỏ hàng | Xóa một sách | Cao | Chỉ còn S2, tổng 80.000. | Đạt | Còn S2, 80.000 đ | [API](api.json)
TC45 | Giỏ hàng | Xóa tất cả | Cao | Hiện giỏ trống, bộ đếm về 0, không còn tiền hàng. | Đạt | 0 bản, 0 đ | [API](api.json)
TC46 | Giỏ hàng | Giữ giỏ sau tải lại | Cao | Giữ hai dòng với số lượng 2 và 1, tổng 280.000. | Đạt | Tải lại có 3 bản, 280.000 đ | [API](api.json) [Đo](flows.json)
TC47 | Giỏ hàng | Tính tổng giỏ | Cao | Hai dòng 200.000 và 240.000, tổng 440.000. | Đạt | 200.000 + 240.000 = 440.000 đ | [API](api.json)
TC48 | Đặt và thanh toán | Đặt đơn hợp lệ | Cao | Có đúng một mã đơn mới, đúng địa chỉ, 2 S1 và tổng 220.000. | Đạt | Một đơn mới, 2 S1, địa chỉ A, 220.000 đ | [API](api.json)
TC49 | Đặt và thanh toán | Giỏ trống | Cao | Không thể đặt hàng, không phát sinh đơn mới. | Đạt | Từ chối giỏ trống, số đơn giữ nguyên | [API](api.json)
TC50 | Đặt và thanh toán | Thiếu địa chỉ | Cao | Báo thiếu địa chỉ, không tạo đơn. | Đạt | Thiếu địa chỉ, không tạo đơn | [UI](evidence/ui50.png) [API](api.json)
TC51 | Đặt và thanh toán | Sai điện thoại | Cao | Cả hai lượt báo lỗi điện thoại, không tạo đơn. | Đạt | Cả hai số điện thoại bị từ chối | [UI](evidence/ui51.png) [API](api.json)
TC52 | Đặt và thanh toán | Thanh toán COD | Cao | Đơn ghi COD, chưa thanh toán, cần thu 220.000 khi giao. | Đạt | COD, PENDING, 220.000 đ | [API](api.json)
TC53 | Đặt và thanh toán | Trực tuyến thành công | Cao | Đơn đã thanh toán, chỉ một giao dịch thành công đúng số tiền. | Đạt | Một giao dịch PAID 220.000 đ | [API](api.json)
TC54 | Đặt và thanh toán | Trực tuyến thất bại | Cao | Báo thất bại, không đánh dấu đã trả tiền hoặc ghi nhận thu thành công. | Đạt | FAILED, chưa ghi thu | [API](api.json)
TC55 | Đặt và thanh toán | Hủy thanh toán | Cao | Giao dịch đã hủy, không thu tiền, đơn chưa thanh toán. | Đạt | Đã hủy và giải phóng tồn | [API](api.json)
TC56 | Đặt và thanh toán | Phí vận chuyển | Cao | Tổng lần lượt 220.000, 235.000 và 220.000, không cộng dồn phí. | Không đạt | Ba lần cùng 220.000 đ. BUG-005 | [Đo](flows.json) [Lỗi](BUG_REPORT.md)
TC57 | Đặt và thanh toán | Nhấn đặt nhiều lần | Cao | Chỉ thêm một đơn 220.000, kho S1 giảm đúng 2. | Đạt | 3 POST đồng thời, một 201, hai 400, còn 3 | [API](api.json)
TC58 | Đặt và thanh toán | Hết hàng khi thanh toán | Cao | A nhận cảnh báo hết hàng, chỉ B có đơn thành công, tồn bằng 0. | Đạt | B đặt thành công, A 409, còn 0 | [API](api.json)
TC59 | Đặt và thanh toán | Thư xác nhận | Cao | Có thư đúng mã, người nhận, địa chỉ, 2 S1, phí 20.000 và tổng 220.000. | Chưa chạy | Thiếu hộp thư thử | 
TC60 | Đặt và thanh toán | Trừ tồn kho | Cao | Tồn từ 5 còn 3, không trừ thêm khi tải lại. | Đạt | Khả dụng 5 → 3, không giảm tiếp | [API](api.json)
TC61 | Khuyến mãi | Mã hợp lệ | Cao | Giảm 20.000 trên tiền sách, tổng gồm phí 200.000. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC62 | Khuyến mãi | Mã không có | Cao | Báo mã không tồn tại, tổng vẫn 220.000. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC63 | Khuyến mãi | Mã hết hạn | Cao | Báo hết hạn, giảm 0, tổng 220.000. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC64 | Khuyến mãi | Chưa đạt mức tối thiểu | Cao | Lần đầu báo thiếu 100.000 hoặc nêu mức tối thiểu, lần sau giảm 20.000. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC65 | Khuyến mãi | Hết lượt sử dụng | Cao | Báo hết lượt, không giảm tiền, tổng 220.000. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC66 | Khuyến mãi | Gỡ mã | Cao | Dòng giảm giá biến mất hoặc về 0, tổng trở lại 220.000. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC67 | Khuyến mãi | Giới hạn giảm | Cao | 10% là 40.000 nhưng chỉ giảm 30.000, phải trả 390.000 gồm phí. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC68 | Đơn hàng | Lịch sử mua | Cao | Có D1 và D2 đúng trạng thái, không có D3. | Một phần | D1 và D2 đúng chủ, D1 bắt đầu ở CONFIRMED | [UI](evidence/ui68.png) [API](api.json)
TC69 | Đơn hàng | Chi tiết đơn | Cao | Đúng 2 S1, đơn giá 100.000, phí 20.000, tổng 220.000, địa chỉ A. | Đạt | D1 đúng địa chỉ, tiền hàng 200.000, phí 20.000 | [API](api.json)
TC70 | Đơn hàng | Hủy khi chờ xác nhận | Cao | D1 đã hủy, tồn về 5, không thể hủy lần hai. | Chưa chạy | COD tự xác nhận ngay | 
TC71 | Đơn hàng | Hủy khi đang giao | Cao | Nút ẩn hoặc thao tác bị từ chối, đơn vẫn đang giao. | Đạt | Hủy khi đang giao trả 409 | [API](api.json)
TC72 | Đơn hàng | Theo dõi đơn | Vừa | A thấy đúng từng trạng thái theo thứ tự, mã đơn giữ nguyên. | Đạt | D1 qua PROCESSING, SHIPPING, COMPLETED | [API](api.json)
TC73 | Đơn hàng | Mua lại | Vừa | Giỏ có 1 S1 giá 110.000, cảnh báo S2 hết hàng, đơn cũ giữ giá cũ. | Chưa chạy | Thiếu luồng mua lại | 
TC74 | Đơn hàng | Đổi trả | Vừa | Có mã yêu cầu gắn D2, đúng một bản S1 và lý do, trạng thái chờ xử lý. | Chưa chạy | Thiếu luồng đổi trả | 
TC75 | Đánh giá | Đánh giá đã mua | Vừa | Có một đánh giá của A đúng nội dung và 5 sao. | Chưa chạy | Chưa có chức năng đánh giá | 
TC76 | Đánh giá | Khách chưa đăng nhập | Vừa | Yêu cầu đăng nhập, số đánh giá không đổi. | Chưa chạy | Chưa có chức năng đánh giá | 
TC77 | Đánh giá | Chưa mua sách | Vừa | Không cho gửi khi chưa nhận sách, không thêm đánh giá. | Chưa chạy | Chưa có chức năng đánh giá | 
TC78 | Đánh giá | Chọn số sao | Vừa | Số sao sáng bằng mức chọn mỗi lần, bản lưu là 5 sao. | Chưa chạy | Chưa có chức năng đánh giá | 
TC79 | Đánh giá | Sửa nhận xét | Vừa | Chỉ một đánh giá, hiện Bìa đẹp và 4 sao. | Chưa chạy | Chưa có chức năng đánh giá | 
TC80 | Đánh giá | Xóa nhận xét | Vừa | Còn 2 đánh giá của người khác, bài của A biến mất. | Chưa chạy | Chưa có chức năng đánh giá | 
TC81 | Đánh giá | Trung bình sao | Vừa | Điểm từ 4 xuống 3, số đánh giá tăng từ 2 lên 3. | Chưa chạy | Chưa có chức năng đánh giá | 
TC82 | Hồ sơ | Xem hồ sơ | Vừa | Tên Nguyễn An, email và số điện thoại trùng A. | Không đạt | Liên kết tên dẫn tới đơn hàng. BUG-006 | [Lỗi](BUG_REPORT.md)
TC83 | Hồ sơ | Cập nhật hồ sơ | Vừa | Tên mới được giữ, email và số điện thoại không đổi. | Chưa chạy | Thiếu hồ sơ và sổ địa chỉ | 
TC84 | Hồ sơ | Đổi mật khẩu | Cao | Chỉ mật khẩu mới đăng nhập được. | Chưa chạy | Thiếu hồ sơ và sổ địa chỉ | 
TC85 | Hồ sơ | Sai mật khẩu cũ | Cao | Báo sai mật khẩu cũ, mật khẩu chuẩn vẫn dùng được. | Chưa chạy | Thiếu hồ sơ và sổ địa chỉ | 
TC86 | Hồ sơ | Thêm địa chỉ | Vừa | Có hai địa chỉ, chọn được địa chỉ mới, mặc định không đổi. | Chưa chạy | Thiếu hồ sơ và sổ địa chỉ | 
TC87 | Hồ sơ | Sửa địa chỉ | Vừa | Hiện 22 Lê Lợi thay cho 20, địa chỉ mặc định giữ nguyên. | Chưa chạy | Thiếu hồ sơ và sổ địa chỉ | 
TC88 | Hồ sơ | Xóa địa chỉ | Vừa | Không còn địa chỉ phụ ở cả hai nơi, địa chỉ mặc định vẫn có. | Chưa chạy | Thiếu hồ sơ và sổ địa chỉ | 
TC89 | Quản trị | Đăng nhập quản trị | Cao | Hiện bảng điều khiển và truy cập được cả hai mục. | Một phần | Q truy cập hai API quản trị, chưa xác minh dashboard | [API](api.json)
TC90 | Quản trị | Thêm sách | Vừa | Có đúng một S4 với thông tin đã nhập, tồn 10. | Một phần | Tạo S4 và nhập kho 10 qua API, chưa tải ảnh và gán tác giả | [API](api.json)
TC91 | Quản trị | Trùng ISBN | Vừa | Báo trùng ISBN, chỉ có S1 và dữ liệu gốc còn nguyên. | Đạt | Trùng ISBN trả 409 | [API](api.json)
TC92 | Quản trị | Giá âm | Vừa | Báo giá không hợp lệ, không có bản ghi mới. | Đạt | Giá âm trả 400 | [API](api.json)
TC93 | Quản trị | Sửa sách | Vừa | Giá mới 105.000 ở cả hai nơi, ISBN và tồn không đổi. | Đạt | Hai phía 105.000 đ, giữ ISBN và tồn 5 | [Đo](flows.json)
TC94 | Quản trị | Xóa sách | Vừa | S4 không còn bán hoặc tìm thấy ở cửa hàng, S1 vẫn hiển thị. | Đạt | S4 ẩn trả 404, S1 trả 200 | [API](api.json)
TC95 | Quản trị | Cập nhật kho | Cao | Kho hiển thị 7, chấp nhận 7 bản và chặn 8. | Đạt | Thêm 7 được, 8 trả 409 | [API](api.json)
TC96 | Quản trị | Quản lý danh mục | Vừa | Có tên ban đầu sau tạo, chỉ còn tên mới sau sửa, biến mất sau xóa. | Một phần | Tạo, sửa và ẩn danh mục, không xóa vật lý | [API](api.json)
TC97 | Quản trị | Xác nhận đơn | Cao | Đã xác nhận, có một lần chuyển trạng thái, tổng giữ 220.000. | Chưa chạy | COD tự xác nhận ngay | 
TC98 | Quản trị | Cập nhật giao hàng | Vừa | Hai bên cùng thấy Đang giao và mã VC001. | Chưa chạy | Không có trường mã vận chuyển | 
TC99 | Quản trị | Khóa khách hàng | Cao | Quản trị hiển thị Đã khóa, B không đăng nhập được. | Chưa chạy | Chưa chuẩn bị tài khoản khóa riêng | 
TC100 | Quản trị | Tạo khuyến mãi | Vừa | Mã được lưu, từ chối đơn 100.000, giảm 20.000 cho đơn 200.000. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC101 | Quản trị | Báo cáo doanh thu | Cao | Tổng 280.000 từ hai đơn hoàn tất, loại đơn hủy và phí giao. | Chưa chạy | Chưa có báo cáo doanh thu và bán chạy | 
TC102 | Quản trị | Báo cáo bán chạy | Vừa | S1 đứng đầu với 5 bản, S2 đứng sau với 4 bản. | Chưa chạy | Chưa có báo cáo doanh thu và bán chạy | 
TC103 | Phi chức năng | Điện thoại | Vừa | Không cuộn ngang, nút mua và ô địa chỉ không bị che, giỏ đúng 1 S1 mỗi lượt độc lập. | Đạt | 360 × 800 và 390 × 844, mỗi lượt 1 S1 và nhập được địa chỉ | [Bổ sung](verify.json) [Đo](repeat.json)
TC104 | Phi chức năng | Máy tính bảng | Vừa | Bộ lọc giữ lựa chọn, thẻ sách không chồng nhau, nút giỏ vẫn dùng được. | Không đạt | Giỏ rộng 0 px, tài liệu tràn 85 px. BUG-003 | [Lỗi](BUG_REPORT.md)
TC105 | Phi chức năng | Đa trình duyệt | Vừa | Cả bốn trình duyệt hoàn thành luồng, mỗi lượt tổng hàng 100.000. | Một phần | Chrome và Edge đạt, chưa có Safari và Firefox | [Đo](flows.json)
TC106 | Phi chức năng | Tốc độ tải | Vừa | Trung vị thời gian hiển thị nội dung lớn nhất của từng trang không quá 2,5 giây. | Đạt | LCP trung vị 376 và 336 ms | [Đo](extra.json)
TC107 | Phi chức năng | Tải đồng thời | Vừa | Trong 5 phút ổn định, ít nhất 95% yêu cầu xong trong 3 giây và dưới 1% lỗi. | Đạt | 4.980 yêu cầu, p95 14 ms, 0 lỗi | [Đo](load.json)
TC108 | Phi chức năng | Quyền quản trị | Cao | Bị từ chối hoặc chuyển trang, không hiện dữ liệu và thao tác quản trị. | Đạt | A bị từ chối quản trị, 403 | [UI](evidence/ui108.png) [API](api.json) [Bổ sung](verify.json)
TC109 | Phi chức năng | Riêng tư đơn hàng | Cao | B thấy D3, A bị từ chối hoặc báo không tìm thấy, không lộ tên, địa chỉ hay giá trị đơn. | Đạt | B xem D3 thành công, A không đọc được | [API](api.json)
TC110 | Phi chức năng | Bảo vệ mật khẩu | Cao | Ký tự bị che, báo cáo xác nhận dùng hàm băm mật khẩu có salt riêng như Argon2id, không lưu bản rõ. | Một phần | Ô mật khẩu che ký tự. Chưa thẩm định lưu trữ | 
TC111 | Phi chức năng | Phiên sau đăng xuất | Cao | Cả hai tab yêu cầu đăng nhập lại, không đọc được dữ liệu đơn. | Đạt | Hai tab không còn D2, API 401 cả hai | [Đo](flows.json)
TC112 | Phi chức năng | Mất mạng khi đặt | Cao | Sau khi hoàn tất chỉ có một đơn 220.000, tồn từ 5 còn 3, không mất giỏ nếu lần đầu chưa tạo đơn. | Đạt | Ngắt phản hồi sau HTTP 201. Số đơn 10 → 11, tổng 220.000 đ, còn 3 | [Đo](last.json)
TC113 | Phi chức năng | Nút và thông báo | Vừa | Liên kết mở đúng trang, báo thêm thành công, cảnh báo vượt tồn rõ ràng và hết lỗi sau khi sửa. | Một phần | Đã kiểm tra thêm sách và giới hạn kho, chưa đủ chuỗi thao tác | 
TC114 | Phi chức năng | Tranh mua bản cuối | Cao | Chỉ một đơn thành công, bên còn lại nhận báo hết hàng, tồn đúng 0 và không âm. | Đạt | A và B đồng thời, một 201 và một 409, còn 0 | [API](api.json)
TC115 | Đăng ký | Mật khẩu đủ 8 ký tự | Vừa | Tạo được tài khoản và đăng nhập thành công. | Đạt | Đăng ký và đăng nhập với 8 ký tự | [API](api.json)
TC116 | Đăng ký | Email có khoảng trắng | Vừa | Theo giả định tự cắt khoảng trắng, email lưu là moi@example.test và đăng nhập được. | Đạt | trimqa@example.test được cắt khoảng trắng, đăng nhập 200 | [Đo](flows.json)
TC117 | Đăng ký | Email khác kiểu chữ | Cao | Báo trùng email, chỉ có một tài khoản A và mật khẩu cũ vẫn dùng được. | Đạt | AN@example.test bị từ chối 409 | [API](api.json)
TC118 | Đăng nhập | Liên kết đã hết hạn | Cao | Báo hết hạn, không đổi mật khẩu và A vẫn đăng nhập được bằng mật khẩu cũ. | Chưa chạy | Chưa có luồng đặt lại mật khẩu và hộp thư thử | 
TC119 | Đăng nhập | Dùng lại liên kết | Cao | Liên kết đã dùng bị từ chối, mật khẩu lần đầu còn hiệu lực. | Chưa chạy | Chưa có luồng đặt lại mật khẩu và hộp thư thử | 
TC120 | Đăng nhập | Phiên hết hạn | Cao | Yêu cầu đăng nhập lại trước khi hiển thị đơn hàng. | Chưa chạy | Chưa chờ hết phiên tự nhiên | 
TC121 | Giỏ hàng | Số lượng bằng 0 | Vừa | Báo số lượng không hợp lệ, giỏ vẫn có 1 S1 giá 100.000 đ. | Đạt | Từ chối 0, giữ 100.000 đ | [API](api.json)
TC122 | Giỏ hàng | Mua đúng số tồn | Cao | Giỏ có đúng 5 S1, thành tiền 500.000 đ, không báo vượt tồn. | Đạt | 5 bản, 500.000 đ | [API](api.json)
TC123 | Đặt và thanh toán | Giá đổi sau khi thêm | Cao | Thông báo giá mới, tiền sách 220.000 đ, tổng 240.000 đ trước khi xác nhận. | Không đạt | Hiển thị 220.000, đơn thực tế 240.000 đ. BUG-001 | [Đo](last.json) [Lỗi](BUG_REPORT.md)
TC124 | Đặt và thanh toán | Sách ngừng bán | Cao | Báo S1 ngừng bán, không tạo đơn mới và tồn vẫn là 5. | Đạt | Sách bị ẩn, 400, số đơn 9 → 9, tồn 5 | [Đo](flows.json)
TC125 | Đặt và thanh toán | Đóng trang sau khi trả tiền | Cao | Một đơn đã trả 220.000 đ, một lần thu tiền, S1 còn 3. | Chưa chạy | Chưa mô phỏng đóng trang khi thanh toán | 
TC126 | Đặt và thanh toán | Thông báo thanh toán lặp | Cao | Một đơn đã thanh toán, ghi thu đúng 220.000 đ một lần, S1 còn 3. | Đạt | Gửi lặp, một PAID, khả dụng 3 | [API](api.json)
TC127 | Đặt và thanh toán | Quá hạn thanh toán | Cao | Đơn hết hạn, không ghi nhận thu tiền, S1 có 5 bản khả dụng. | Đạt | Đơn 14 CANCELLED / EXPIRED, chưa thu tiền, khả dụng 5 | [Đo](last.json)
TC128 | Đặt và thanh toán | Thử lại thanh toán | Cao | Một đơn, chỉ lần sau ghi thu 220.000 đ, S1 còn 3. | Đạt | FAILED rồi PAID cùng đơn, khả dụng 3 | [API](api.json)
TC129 | Khuyến mãi | Mất điều kiện giảm giá | Cao | Không còn giảm giá, tiền sách 100.000 đ và tổng 120.000 đ. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC130 | Khuyến mãi | Đúng mốc hết hạn | Vừa | Trước T tổng 200.000 đ, đúng T báo hết hạn và tổng 220.000 đ. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC131 | Khuyến mãi | Tranh lượt mã cuối | Cao | Chỉ một đơn được giảm 20.000 đ, mã còn 0 lượt. Người kia được báo hết lượt trước khi trả đủ giá. | Chưa chạy | Chưa có luồng mã giảm giá | 
TC132 | Đơn hàng | Hủy đơn đã trả tiền | Cao | Đơn đã hủy, hoàn đúng 220.000 đ một lần và S1 về 5. | Chưa chạy | Chưa có luồng hoàn tiền | 
TC133 | Đơn hàng | Đổi địa chỉ sau đặt | Vừa | Hồ sơ hiện 20 Lê Lợi, D1 vẫn giao đến 10 Lê Lợi. | Chưa chạy | Thiếu hồ sơ và sổ địa chỉ | 
TC134 | Đơn hàng | Đổi trả quá hạn | Vừa | Hiển thị lý do hết hạn, không phát sinh yêu cầu mới. | Chưa chạy | Chưa có luồng đổi trả | 
TC135 | Quản trị | Xóa sách đã bán | Cao | Lịch sử D2 giữ tên, số lượng, giá lúc mua và doanh thu không đổi. | Chưa chạy | Thiếu báo cáo đối chiếu doanh thu | 
TC136 | Quản trị | Nhập tồn âm | Cao | Báo tồn không hợp lệ, S1 vẫn còn 5. | Đạt | Tồn âm trả 400, số lượng không đổi | [API](api.json)
TC137 | Quản trị | Chuyển sai trạng thái | Cao | Không cho phép chuyển thẳng, D1 vẫn chờ xác nhận. | Một phần | Chuyển CONFIRMED → COMPLETED bị chặn 409. D1 không có trạng thái chờ | [API](api.json)
TC138 | Phi chức năng | Dùng bàn phím | Vừa | Luôn thấy vị trí focus, không bị kẹt và giỏ có 1 S1. | Một phần | Dùng phím Tab và Enter mở giỏ, 1 S1 nhưng chưa xác minh focus ở mọi bước | [Đo](last.json)
TC139 | Quản trị | Ảnh bìa quá lớn | Vừa | Báo vượt dung lượng, bìa cũ không thay đổi. | Chưa chạy | Màn hình dùng URL bìa, chưa có tải tệp | 
