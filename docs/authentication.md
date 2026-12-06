# Tài khoản và hồ sơ website

## Định danh và dữ liệu

Đăng ký website tạo `Accounts.account_id=ACC_<UUID>`, `Users.user_id=WEB_<UUID>` với `data_origin=website`, và một hàng User_Account_Mapping trong cùng transaction. UUID được tạo bằng node:crypto; không dùng số dòng hoặc COUNT để cấp mã. Lỗi bất kỳ bước nào hoàn tác toàn bộ. Tài khoản mới chưa có rating; không lấy lịch sử của U001… để tạo lịch sử giả.

Ngoại lệ riêng của `npm run db:import:local` là nhập các tài khoản từ CSV cục bộ cùng bộ ratings tương ứng: `account_id` vẫn là UUID mới, còn `Users.user_id` và `User_Account_Mapping.user_id` giữ nguyên ID nguồn, kể cả `U001…`. Chỉ importer này được phép tạo mapping như vậy; luồng đăng ký website không đổi. `--include-demo-products` là lựa chọn tường minh để thêm catalog 150 sản phẩm `MOCK_HEADPHONES` cho dry-run/nhập; không sửa tệp catalog hoặc CSV nguồn, mọi sản phẩm được gắn `data_origin=simulated`, và mã sản phẩm đã có sẽ làm lô bị từ chối thay vì ghi đè. Dry-run bắt buộc mở DB chỉ đọc, không migration/khởi tạo, và chỉ trả số liệu tổng hợp. Chế độ ghi cần chỉ định rõ cả `--write` và, nếu cần catalog đó, `--include-demo-products`; Products, Users, Accounts, mappings và Ratings được ghi trong cùng transaction hoặc rollback toàn bộ. Chỉ thực hiện ghi sau khi người dùng xem và xác nhận dry-run.

Hồ sơ U001… và các split Train/Validation/Test thuộc nghiên cứu mô phỏng. Thêm hồ sơ website trong SQLite vận hành không sửa các tệp split. Bộ chạy thực nghiệm phải đọc đúng các tệp đã chốt và không tự lấy mọi Users/Ratings trong SQLite vận hành.

Không có chức năng quản trị gán account vào profile mô phỏng hoặc tạo tài khoản demo có sẵn lịch sử ở lần này. Cường phối hợp phần demo sau; cần thiết kế rõ trước khi thêm.

## API

| API | Body / kết quả |
| --- | --- |
| POST /api/auth/register | `{full_name,email,password,confirm_password}`; 201 `{success:true,data:{user}}`; chưa tự đăng nhập |
| POST /api/auth/login | `{email,password}`; 200 `{success:true,data:{user}}` và cookie phiên mới |
| POST /api/auth/logout | Body `{}`; 200 `{success:true,data:null}`; thu hồi phiên hiện tại, xóa cookie |
| GET /api/auth/me | `{success:true,data:{authenticated,user,authentication_implemented:true}}`; user=null nếu chưa đăng nhập |

User công khai chứa account_id, user_id, email, full_name và created_at (ngày tạo lấy từ Accounts). Trang tổng quan dùng `full_name` cho tên hiển thị; email là thông tin đăng nhập vì schema chưa có username riêng. Không có mật khẩu, password_hash hoặc token phiên trong JSON. Email được lưu chữ thường; so khớp không phân biệt hoa/thường. Mật khẩu giữ nguyên ký tự, 8–128 ký tự theo hợp đồng hiện có; tên tối đa 100 ký tự đầu vào, không được rỗng sau khi bỏ khoảng trắng hai đầu. Đăng ký trùng email trả 409; sai email hoặc mật khẩu đăng nhập trả cùng thông báo 401.

## Băm mật khẩu và phiên

Dùng scrypt của Node.js, salt ngẫu nhiên 16 byte cho mỗi mật khẩu, N=32768, r=8, p=3, khóa 64 byte; so sánh bằng timingSafeEqual. Không thêm dependency ngoài bộ khung.

Migration 003 thêm Account_Sessions; không chỉnh migration đã áp dụng. Cookie chứa token ngẫu nhiên 32 byte; SQLite chỉ lưu SHA-256 của token cùng account và hạn dùng. Không cần ký cookie bằng SESSION_SECRET vì danh tính chỉ được tin khi token khớp phiên còn hạn trong SQLite.

Phiên hết hạn tuyệt đối sau SESSION_TTL_SECONDS (mặc định 28800 giây), không tự kéo dài theo hoạt động. Tải lại hoặc khởi động lại máy chủ vẫn giữ phiên nếu SQLite chưa đổi và phiên chưa hết hạn. Login thay thế phiên đang gửi theo cookie; browser khác có phiên riêng. Logout chỉ thu hồi phiên hiện tại. Các phiên hết hạn được dọn khi đăng nhập; phiên hết hạn gửi vào cũng bị xóa.

Cookie HttpOnly, SameSite=Lax, Path=/; production có Secure và tiền tố __Host-. Dùng HTTPS ở production. APP_ORIGIN đặt theo origin công khai nếu có reverse proxy; không tự tin X-Forwarded-For/Proto từ client. Khi chạy local, dùng nhất quán 127.0.0.1 hoặc localhost.

API thay đổi trạng thái kiểm tra Origin và Sec-Fetch-Site, từ chối nguồn ngoài bằng 403. Postman không có Origin vẫn gọi được; browser không có Origin được bảo vệ thêm bằng SameSite và kiểm tra dữ liệu đầu vào. Đăng ký/đăng nhập có giới hạn chung 30 yêu cầu/IP/5 phút trên mỗi tiến trình, trả 429 kèm Retry-After. Khi triển khai nhiều máy cần kho giới hạn dùng chung.

## Điểm bàn giao cho phần khác

- Middleware đã xác thực đặt `req.session={accountId,userId}` và `req.user` từ DB. Không lấy các định danh do body/query gửi để chọn người đánh giá.
- Cường tiếp tục có thể nhận accountId như controller hiện tại, tra User_Account_Mapping để lấy user_id. Dùng truy vấn tham số hóa và kiểm tra mapping thuộc account được xác thực.
- Vanh dùng getAuthState để cập nhật giao diện; header hiển thị tên bằng textContent và gọi POST logout thật. Các biểu mẫu sẵn có tự mở khi capability true.
- `/api/ratings/me`, `PUT /api/ratings/:productId` và `DELETE /api/ratings/:productId` hoạt động với phiên đăng nhập; thao tác xóa chỉ áp dụng cho đánh giá của hồ sơ thuộc phiên và ghi audit; `/api/recommendations` vẫn trả 401 khi chưa đăng nhập và 501 khi đã đăng nhập do phần điều phối chưa hoàn tất.
- Trang `/history.html` đọc thông tin tài khoản qua `/api/auth/me` và lịch sử đánh giá thật qua `/api/ratings/me`; không dùng dữ liệu demo hoặc dữ liệu hồ sơ mô phỏng. Lịch sử mua hàng chưa được triển khai vì hệ thống chưa có dữ liệu đơn hàng.

## Kiểm tra thủ công

Chạy npm ci, npm run db:init, npm run dev. Đăng ký một tài khoản ở /register.html, đăng nhập tại /login.html, kiểm tra header hiện tên và nút đăng xuất. Tải lại trang để kiểm tra phiên. Mở `/history.html` để xác nhận tên, email, ngày tạo và lịch sử rating của tài khoản đang đăng nhập; tài khoản chưa có rating cần thấy trạng thái rỗng. Bấm đăng xuất, tải lại để xác nhận trạng thái khách. Thử email trùng, mật khẩu sai và tài khoản thứ hai. Danh mục có thể rỗng khi chưa nhập dữ liệu; gợi ý vẫn chưa triển khai.

## Tham khảo kỹ thuật

- [Node.js crypto](https://nodejs.org/api/crypto.html)
- [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
