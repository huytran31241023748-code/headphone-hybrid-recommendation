# Chạy thử thực nghiệm Giai đoạn 2

Giải nén vào thư mục riêng. Mở Terminal tại thư mục chứa run.mjs và dùng Node.js 24 hoặc 26.

```powershell
node run.mjs du-lieu-demo.json ket-qua-demo-lan-2
```

Chương trình tạo CSV tổng hợp và JSON chi tiết. Dùng tên mới cho mỗi lần chạy. Mở ket-qua-demo.csv để xem mẫu đầu ra. Số liệu demo chỉ dùng để kiểm tra chương trình.

Dữ liệu đầu vào có cấu trúc như du-lieu-demo.json. Khi đã có bản chính thức, dùng dataKind là official và thay các mảng products, train, validation, test bằng dữ liệu nhóm bàn giao. Mỗi cặp người dùng và sản phẩm xuất hiện đúng một lần trong toàn bộ ba tập. Chương trình có nhiệm vụ kiểm tra và sử dụng các tập đã chia.

Cấu hình chạy thử dùng Precision@5 rồi Recall@5 trên Validation để chọn số láng giềng và α. Test sử dụng cấu hình đã chọn và tắt dự phòng.

CBF, Hybrid và xếp hạng lấy từ nhánh main. UBCF và hàm tính chỉ số lấy từ PR #8 để thử giao tiếp giữa các mô-đun. Hai tệp PR dùng đuôi .cjs để chạy cùng các module ES. Bộ chạy ghép đầu ra recommendations/items và mảng điểm UBCF trước khi đưa vào Hybrid. Tệp này chạy độc lập với website.

Nguồn mã nhóm
https://github.com/huytran31241023748-code/headphone-hybrid-recommendation
https://github.com/huytran31241023748-code/headphone-hybrid-recommendation/pull/8
