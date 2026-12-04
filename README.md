# Kim Anh – Giai đoạn 2: Content-based Filtering

## Tệp bàn giao
- `cbf.js`: mô-đun CBF độc lập, CommonJS, không cần thư viện ngoài.
- `products.json`: 150 sản phẩm HP001–HP150 từ sheet `San_pham_sach`.
- `test_cbf.js`: kiểm thử luồng cơ bản bằng rating minh họa (không phải dữ liệu nghiên cứu thật).
- `Bao_cao_Kim_Anh_GD2.docx`: nội dung báo cáo các mục được giao và ghi chú bàn giao.

## Cách chạy
Yêu cầu Node.js. Đặt ba tệp `cbf.js`, `products.json`, `test_cbf.js` cùng thư mục, sau đó:
```bash
node test_cbf.js
```

## Cách gọi từ backend
```js
const { recommendContentBased } = require("./cbf");
const result = recommendContentBased({
  userId: "U001",
  products,  // danh sách Products lấy từ SQLite
  ratings,   // [{ user_id, product_id, rating }]
  topN: 5
});
```

## Quy ước thuật toán
Vector 7 chiều, theo đúng thứ tự:
`[In-ear, On-ear, Over-ear, Bluetooth, Wired, ANC, price_minmax]`.
`Both` kích hoạt cả hai chiều Bluetooth và Wired. Giá chuẩn hóa Min-Max trên danh mục sản phẩm được truyền vào. Hồ sơ chỉ lấy rating >= 4 và tính trung bình vector có trọng số bằng rating gốc. Cosine dùng để xếp hạng; sản phẩm đã được người dùng đánh giá bị loại.

## Trạng thái và lưu ý tích hợp
- `OK`: có danh sách cá nhân hóa.
- `NEW_USER`: người dùng chưa có rating.
- `NO_POSITIVE_HISTORY`: có rating nhưng không có rating >= 4.
- `NO_CANDIDATES`: không còn sản phẩm chưa đánh giá để gợi ý.

Các trạng thái không có hồ sơ không được tự chuyển thành điểm 0; Huy/Quyên xử lý ở tầng Hybrid/dự phòng. Mô-đun không tự đọc SQLite, không biết account_id và không tự ánh xạ tài khoản website sang `user_id`; backend cần truyền đúng `userId` nghiên cứu theo quy ước nhóm đã chốt. `score` là điểm cosine nội bộ, không phải số sao.
