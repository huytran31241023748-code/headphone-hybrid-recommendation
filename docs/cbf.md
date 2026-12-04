# Hợp đồng module Content-based Filtering

Mã được tổ chức lại từ đóng góp CBF ban đầu, giữ cách mã hóa, hồ sơ trung bình có trọng số và phép tính Cosine. Dùng ES Modules giống bộ khung; không có một bản thuật toán thứ hai ở gốc repository.

## Vị trí và cách gọi

```js
import { scoreContentBased } from './src/recommendation/cbf.js';
const result = scoreContentBased({ userId: 'U001', products, ratings });
```

`products` là danh mục được phép dùng; `ratings` là tập đánh giá được phép dùng cho lần chạy, chỉ dùng Train khi tính gợi ý trong thực nghiệm. Module không tự đọc SQLite, tài khoản, DOM hoặc tập Test. `userId` là định danh hồ sơ do bộ điều phối truyền vào, không tự gán tài khoản website cho hồ sơ mô phỏng.

`encodeProducts` ở `src/recommendation/feature-encoder.js` trả `{products,minPrice,maxPrice,featureNames}`; mỗi sản phẩm có `_cbfVector` 7 chiều theo thứ tự In-ear, On-ear, Over-ear, Bluetooth, Wired, ANC, giá Min-Max. Giá được chuẩn hóa trên đúng danh mục truyền vào. Both kích hoạt cả hai chiều kết nối; giá bằng nhau cho chiều giá bằng 0. Không đưa màu, ảnh, pin, microphone hoặc nhãn kết quả vào vector.

## Hồ sơ và điểm

Hồ sơ chỉ dùng đánh giá >=4, trung bình vector có trọng số bằng số sao gốc. Loại mọi sản phẩm người dùng đã đánh giá, kể cả đánh giá thấp. Giữ điểm Cosine thô cho tất cả ứng viên; không cắt Top-5, chuẩn hóa điểm giữa các phương pháp hoặc làm tròn trước Hybrid. Tham số `config.topN` không cắt đầu ra CBF.

## Đầu ra

`{user_id,method:'cbf',status,profile,scores,feature_names,price_min_vnd,price_max_vnd}`.

Trạng thái module: `ok`, `new_user`, `no_positive_history`, `no_candidates`. Chúng không phải trạng thái HTTP hoặc ba trạng thái hiển thị của API gợi ý. Khi không có hồ sơ, `profile=null`, `scores=[]`; tầng điều phối quyết định phương án khác/dự phòng.

Một phần tử scores: `{product_id,score,status,evidence}`. `score` hữu hạn hoặc null khi không tính được; `status` là `scored` hoặc `missing_score`. Không đổi null thành 0. `evidence` có `matched_features` và `reason`; chỉ ghi thuộc tính có đóng góp thật. Với sản phẩm Both, chỉ ghi trùng khớp toàn bộ kết nối nếu cả hai chiều đều xuất hiện trong hồ sơ; câu lý do chi tiết có thể mô tả phần kết nối thực sự trùng. Không kết luận người dùng thích một khoảng giá từ một chiều đã chuẩn hóa.

## Ranh giới triển khai

CBF độc lập chưa đồng nghĩa website đã có gợi ý cá nhân hóa. Bộ điều phối, UBCF, chuẩn hóa, Hybrid, dự phòng và thực nghiệm tiếp tục theo phân công. Khi chốt đầu ra khác, cập nhật đồng thời bên gọi và hợp đồng, không sửa tên riêng ở một module.

## Kiểm tra

Chạy `node --test tests/cbf.test.js`, `npm run check` và `npm test`. Bộ 150 sản phẩm được giữ nguyên tại `tests/fixtures/cbf-products.json` để kiểm tra tương thích với đóng góp ban đầu; nguồn/ngày/giá trong tệp chưa được tái xác minh ở lần sửa này. Đây không phải bộ dữ liệu vận hành hoặc bộ Train/Validation/Test đã nghiệm thu. Các kiểm thử số học sử dụng tập nhỏ tổng hợp và phép tính tay, không tạo kết quả nghiên cứu.
