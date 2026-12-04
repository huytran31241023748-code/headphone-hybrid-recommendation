# Giao diện và giải thích gợi ý

## API thật và chế độ minh họa

- `/recommendations.html` luôn gọi `GET /api/recommendations`; không gửi user_id hoặc tham số thuật toán từ trình duyệt.
- Chưa đăng nhập: giữ phản hồi 401 và hiển thị yêu cầu đăng nhập. Lỗi mạng/máy chủ: hiển thị lỗi và nút thử lại; không thay bằng dữ liệu mẫu.
- Mở `/recommendations.html?demo=1` để xem giao diện bằng dữ liệu minh họa. Nhãn ghi rõ đây không phải kết quả thuật toán hoặc lịch sử thực của người dùng.
- Có thể thêm `&mau=co-goi-y`, `&mau=it-ket-qua`, `&mau=du-phong`, `&mau=chua-du-lich-su`, `&mau=chua-dang-nhap`, `&mau=loi` hoặc `&mau=dang-tai`. Chỉ `mau` không tự bật chế độ minh họa.
- Các bản ghi mẫu có `data_origin=simulated`, không nhập SQLite hoặc dùng làm kết quả thực nghiệm.

## Tích hợp thẻ sản phẩm

Gọi `productCard(item, { reason: item.reason, demo })`. Bản sửa giao diện sản phẩm của PR #3 chuyển CSS thẻ sang `components.css` và giữ `demo=1` khi mở chi tiết từ thẻ minh họa. Không sao chép CSS danh mục vào PR này; kiểm tra chung sau khi có cả hai thay đổi.

## Lý do và trạng thái

- CBF: dùng thuộc tính trùng khớp hoặc câu lý do có trong evidence; không suy ra sở thích giá từ một chiều vector.
- UBCF: khi có `neighbor_count` nguyên dương, dùng câu trung tính về đánh giá của người dùng tương đồng. Trường này phải là số láng giềng thật sự tham gia dự đoán sản phẩm; không kết luận họ chấm điểm cao chỉ từ số lượng.
- Hybrid: ưu tiên bằng chứng CBF, sau đó UBCF; không đủ bằng chứng thì trả null.
- `insufficient_history` do backend quyết định. Danh sách cá nhân hóa/dự phòng rỗng chỉ hiển thị chưa có sản phẩm, không suy diễn thành người dùng thiếu lịch sử.
- Giữ thứ tự backend, không hiển thị điểm nội bộ, hiển thị tối đa 5 mục và không thêm sản phẩm giả cho đủ.

## Phần chưa hoàn thành

Backend xác thực, bộ điều phối Hybrid và dữ liệu nghiên cứu vẫn cần triển khai/tích hợp. Quy tắc dự phòng và các trường evidence chi tiết cần được thống nhất với module thuật toán. PR này không lựa chọn trọng số hoặc tạo kết quả thực nghiệm. Quy tắc hòa hiện có trong ranker được giữ nguyên để tránh đổi thuật toán trong lần sửa giao diện.

## Kiểm tra

Chạy `npm run check` và `npm test`. Kiểm thử giao diện dùng DOM/API giả lập riêng để kiểm tra hành vi, không chứng minh backend đã hoàn thiện. Kiểm tra trực quan các trạng thái qua Express trước khi nghiệm thu tích hợp.
