# Hướng dẫn cộng tác

Tài liệu này quy định cách phối hợp và bàn giao mã nguồn. Quy tắc kỹ thuật được tách tại [PROJECT_CONVENTIONS.md](docs/PROJECT_CONVENTIONS.md); cách cài đặt và chạy tại [README.md](README.md).

## 1. Nguyên tắc chung

Sử dụng một repository và một bộ khung. Mỗi phần việc có người phụ trách chính; người đóng góp làm trên nhánh chức năng, gửi Pull Request (PR), người duy trì kiểm tra và hợp nhất. Không đưa mã trực tiếp vào `main` theo quy trình cộng tác.

Đây là quy trình làm việc; tài liệu không tự bật branch protection hoặc thay đổi quyền GitHub.

## 2. Chuẩn bị trước khi nhận việc

Chấp nhận lời mời cộng tác, Clone repository, đọc README, cài thư viện và chạy khung. Xác định phạm vi tệp cần sửa và đầu vào từ phần khác. Nếu chưa có đầu vào, sử dụng fixture được ghi rõ là minh họa, không mô tả thành dữ liệu thật hoặc chức năng hoàn chỉnh.

## 3. Phân định phạm vi sửa

Được chủ động tạo/tách tệp nội bộ theo chức năng đang thực hiện. Không cần xin phép cho từng tệp nhỏ. Trao đổi với người duy trì và bên sử dụng khi thay đổi API, dữ liệu, đầu ra thuật toán, thư viện, cấu hình hoặc tệp dùng chung. Không ghi đè phần người khác phụ trách để giải quyết lỗi nhanh.

## 4. Tên nhánh theo chức năng

Tên viết thường, tiếng Anh, không khoảng trắng; dùng dấu gạch ngang:

| Loại | Mục đích | Ví dụ |
| --- | --- | --- |
| `feature/` | Chức năng mới | `feature/authentication-api`, `feature/content-based-filtering` |
| `fix/` | Sửa lỗi | `fix/rating-update` |
| `docs/` | Sửa tài liệu | `docs/setup-guide` |
| `chore/` | Khung, cấu hình, thư viện | `chore/project-setup` |

Không dùng tên cá nhân, số giai đoạn hoặc tên chung như `update`, `test123`. API và giao diện có thể dùng nhánh độc lập, ví dụ `feature/ratings-api` và `feature/ratings-history-ui`.

## 5. Tạo nhánh bằng GitHub Desktop

1. Lưu/commit phần đang làm trước khi chuyển nhánh.
2. Chọn `Current Branch → main`, bấm `Fetch origin`, rồi `Pull origin` nếu có.
3. Chọn `Current Branch → New Branch`, nhập tên chức năng và chọn tạo từ `main`.
4. Bấm `Create Branch`, sau đó `Publish branch`.
5. Kiểm tra tên nhánh trước khi sửa trong VS Code.

Không tải ZIP để thay thế thư mục Clone sau mỗi cập nhật. Không lấy nhánh chưa hoàn chỉnh của phần khác làm nền khi chưa thống nhất cách phối hợp.

## 6. Phạm vi một nhánh

Một nhánh chứa một chức năng hoặc nhóm thay đổi liên quan, có thể gồm nhiều tệp và nhiều commit. Không tạo nhánh cho từng tệp; không gom những thay đổi không liên quan vào cùng PR. Có thể gửi Draft PR để trao đổi sớm, ghi rõ phần còn thiếu.

## 7. Kiểm tra trước khi gửi

- Chạy chức năng vừa sửa và những luồng có thể bị ảnh hưởng.
- Chạy `npm run check` và các kiểm thử phù hợp; với thay đổi khung/API/dữ liệu, chạy `npm test`.
- Kiểm tra danh sách tệp bị thêm, sửa, xóa; không gửi `.env`, SQLite runtime hoặc `node_modules`.
- Nếu thay đổi cách chạy hoặc hợp đồng kết nối, cập nhật README/quy ước cùng PR.
- Khi hoàn thiện một phần đang có stub, cập nhật trạng thái và kiểm thử; không giữ kết quả giả để vượt kiểm tra.

## 8. Commit và push

Trong GitHub Desktop, kiểm tra nhánh, chọn tệp cần gửi ở `Changes`, điền Summary, bấm `Commit to …`, rồi `Push origin`. Commit chỉ ghi nhận trên máy; push mới đưa lên GitHub.

Thông điệp mô tả thay đổi cụ thể, ví dụ `Thêm API cập nhật đánh giá` hoặc `Sửa xử lý không có láng giềng`. Không dùng `xong`, `update` hoặc `sửa` mà không có nội dung.

## 9. Tạo Pull Request

Sau khi push, chọn `Preview Pull Request`, xác nhận nhánh đích `main`, kiểm tra diff và chọn `Create Pull Request`. Trên GitHub, nhập tiêu đề theo chức năng, ví dụ `Xây dựng API đăng ký và đăng nhập`.

Mô tả theo mẫu PR: thay đổi, cách kiểm tra, phụ thuộc, kết quả thực tế, phần còn thiếu và ảnh hưởng tới phần khác. Người thực hiện được nhận diện qua tài khoản; không đưa tên hoặc deadline cá nhân vào tên nhánh.

## 10. Sửa theo nhận xét

Khi PR còn mở, sửa trên chính nhánh đó, commit và push tiếp; PR tự nhận các commit mới. Trả lời ngắn về phần đã sửa. Không mở PR khác chỉ để bổ sung cho cùng yêu cầu đang được kiểm tra.

## 11. Xung đột và cập nhật từ main

Thông báo tệp xung đột, bước gây lỗi và người liên quan. Không chọn ghi đè toàn bộ hoặc xóa đoạn mã chưa hiểu. Người duy trì phối hợp đưa thay đổi từ `main` vào nhánh đang làm, sau đó chạy lại phần liên quan. Không force-push hoặc viết lại lịch sử nhánh chung.

Cập nhật `main` trên máy không tự cập nhật các nhánh khác. Nếu vẫn đang làm trên nhánh cũ, cần hợp nhất cập nhật vào đúng nhánh đó.

## 12. Kết thúc phần việc

Sau khi PR được hợp nhất: chuyển sang `main`, Fetch/Pull, chạy lại phiên bản chung rồi tạo nhánh mới cho công việc tiếp theo. Không tiếp tục đưa chức năng khác vào nhánh đã kết thúc. Không xóa nhánh còn PR mở hoặc còn công việc chưa bàn giao.

## 13. Điều kiện bàn giao và báo lỗi

Bàn giao tích hợp hoàn tất khi mã đã push, có PR, có hướng dẫn kiểm tra, nhận xét đã được xử lý hoặc giới hạn đã được thống nhất, và người duy trì đã hợp nhất.

Báo lỗi gồm trang/chức năng, bước tái hiện, dữ liệu thử, kết quả mong đợi/thực tế và thông báo lỗi. Không gửi mật khẩu thật trong ảnh/log. Nếu bản sửa làm thay đổi kết quả nghiên cứu, xác định các lần chạy cần thực hiện lại; không trộn số liệu từ những phiên bản khác nhau.

Không có yêu cầu nộp tiến độ hằng ngày hoặc deadline cá nhân trong tài liệu này.
