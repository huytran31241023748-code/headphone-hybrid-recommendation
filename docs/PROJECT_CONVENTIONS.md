# Quy ước kỹ thuật dự án

Đây là hợp đồng kỹ thuật chung để các phần phát triển độc lập có thể tích hợp. [CONTRIBUTING.md](../CONTRIBUTING.md) quy định cách cộng tác; [README.md](../README.md) hướng dẫn chạy. Các thay đổi phá vỡ hợp đồng phải đi cùng mã gọi và tài liệu cập nhật trong PR.

## 1. Công nghệ và phạm vi

HTML/CSS/JavaScript và Bootstrap, backend Express, SQLite. Dùng JavaScript ES Modules (`import/export`); trang HTML tải script bằng `type="module"`. Không thêm framework giao diện, ORM hoặc hệ thống build khi chưa thống nhất nhu cầu.

Phạm vi: tài khoản, danh mục/chi tiết, đánh giá 1–5 sao và lịch sử, tối đa năm gợi ý cùng giải thích, xử lý thiếu dữ liệu, thực nghiệm CBF/UBCF/Hybrid. Không tự thêm giỏ hàng, thanh toán, đơn hàng, quản trị thương mại hoặc khảo sát.

Trên website, Hybrid là phương pháp mặc định. Bộ chọn thuật toán, alpha, k, m thuộc cấu hình nghiên cứu, không thuộc giao diện người dùng.

## 2. Cấu trúc và trách nhiệm

| Khu vực | Trách nhiệm | Không đặt vào đây |
| --- | --- | --- |
| `public/` | HTML và tài nguyên được trình duyệt tải | SQLite, tệp đánh giá, khóa cấu hình |
| `public/js/core/` | Gọi API, trạng thái tài khoản, định dạng | SQL, thuật toán gợi ý |
| `public/js/components/` | Header, thẻ sản phẩm, rating form, danh sách gợi ý | Bản sao toàn bộ trang |
| `public/js/pages/` | Điều khiển một trang và gắn component | Quy tắc backend duy nhất |
| `src/routes/` | Đường dẫn, phương thức, middleware | Tính điểm hoặc SQL |
| `src/controllers/` | Nhận yêu cầu, gọi service, trả HTTP | Thuật toán dài, mật khẩu trong phản hồi |
| `src/services/` | Nghiệp vụ và điều phối | Mã DOM |
| `src/repositories/` | Truy vấn tham số hóa | Đọc req/res hoặc chọn giao diện |
| `src/recommendation/` | Tính toán độc lập với HTTP | Tự truy cập DB đầy đủ hoặc tập Test |
| `src/db/` | Kết nối, migration, nhập dữ liệu | Trình bày giao diện |
| `experiments/` | Chia/kiểm tra dữ liệu, gọi cùng module thuật toán, đo chỉ số | Một bản thuật toán khác website |
| `tests/` | Kiểm tra hành vi bằng dữ liệu thử riêng | Dữ liệu kết quả dùng làm báo cáo |

`server.js` chỉ mở cổng và đóng tài nguyên; `app.js` lắp middleware/routes/static. Không tạo server Express thứ hai cho mỗi tính năng. Giao diện và API chạy cùng origin.

Các điểm bắt đầu: tài khoản tại `auth.*`; sản phẩm tại `products.*`; đánh giá/lịch sử tại `ratings.*`; gợi ý tại `recommendations.*` và `src/recommendation/`. Tệp dùng chung phải có người phụ trách chính được xác định trong PR, không gắn tên cá nhân vào mã hay tài liệu công khai.

## 3. Đặt tên và tổ chức tệp

Tên tiếng Anh, chữ thường, không khoảng trắng; nối từ bằng `-`. Ví dụ `product-detail.js`, `rating-form.js`. Backend dùng hậu tố nhiệm vụ như `.routes.js`, `.controller.js`, `.service.js`, `.repository.js`, `.validator.js`.

Được thêm/tách tệp trong khu vực chức năng khi có trách nhiệm rõ ràng. Không bắt buộc mỗi hàm phải thành một tệp. Thành phần dùng lại đặt ở thư mục chung và tái sử dụng bằng import; không copy để tạo phiên bản khác nhau.

Giữ chính xác chữ hoa/thường trong đường dẫn để chạy được trên Linux. Mã JS dùng camelCase cho tên hàm/biến; trường dữ liệu và payload dùng tên đã thống nhất bên dưới, không tự đổi thành camelCase.

## 4. Giao diện

- Tiếng Việt, Arial, nội dung chính từ 16px; hướng thiết kế desktop 1440px, co giãn được ở laptop và màn hình nhỏ.
- Màu chính `#2563EB`, nền `#F8FAFC`, khung trắng, chữ `#0F172A`. `base.css` và `components.css` giữ phong cách chung.
- Các trang: `/`, `/product-detail.html?id=HP001`, `/register.html`, `/login.html`, `/history.html`, `/recommendations.html`.
- Trang chi tiết gắn `rating-form.js`; danh mục và gợi ý dùng `product-card.js`. Phần trang không sao chép component để tùy biến riêng.
- Gọi API qua `api-client.js`; dùng đường dẫn tương đối `/api`, không ghi cứng localhost riêng trong từng trang.
- Hiển thị đang tải, rỗng, lỗi, thiếu lịch sử và dự phòng đúng trạng thái thực tế.
- Dữ liệu từ API đưa vào DOM bằng `textContent` hoặc thuộc tính an toàn; không ghép nội dung người dùng vào `innerHTML`.
- Ảnh thiếu/lỗi dùng placeholder tự tạo. Sản phẩm mô phỏng phải được nhận diện, không hiển thị như sản phẩm thương mại đã xác minh.
- Biểu mẫu tài khoản và đánh giá chỉ mở theo phiên thật từ `/api/auth/me`; không lưu mật khẩu vào localStorage hoặc tạo đăng nhập giả.

## 5. Dữ liệu và định danh

### Products

Giữ các trường sau khi nhập CSV/JSON:

| Trường | Kiểu/miền | Quy tắc |
| --- | --- | --- |
| `product_id` | Chuỗi `HP001`, `HP1000`… | Khóa bất biến, không trùng |
| `name`, `brand` | Chuỗi | Bắt buộc; dữ liệu mô phỏng không đồng nghĩa model thật |
| `price_vnd` | Số nguyên không âm | VNĐ, không lưu ký hiệu tiền hoặc dấu phân tách |
| `wear_type` | `In-ear`, `On-ear`, `Over-ear` | Không tự điền khi thiếu |
| `connection` | `Bluetooth`, `Wired`, `Both` | `Both` nghĩa là Bluetooth và có dây theo mã hóa CBF |
| `anc` | Số nguyên `0` hoặc `1` | Thiếu thông tin không đồng nghĩa không có ANC |
| `battery_hours` | Số không âm hoặc null | Không dùng 0 thay cho không áp dụng |
| `water_resistance` | Chuỗi hoặc null | Không suy diễn null thành không kháng nước |
| `microphone` | `Có`, `Không`, `Unknown` | Giữ miền giá trị nhất quán |
| `color`, `description` | Chuỗi | Mô tả đúng nguồn gốc dữ liệu |
| `image_url` | Đường dẫn ảnh hoặc null | Ảnh nội bộ bắt đầu `/assets/images/`; URL ngoài chỉ HTTP(S) |
| `source_url`, `checked_date` | Chuỗi hoặc null | Chỉ ghi thông tin thực sự kiểm tra; ngày `YYYY-MM-DD` |
| `data_origin` | Chuỗi | Ghi rõ `simulated`, `collected`… theo nguồn thực tế |

Trong bản khung, `name`, `brand`, giá, kiểu đeo, kết nối, ANC, microphone, màu, mô tả và nguồn gốc là bắt buộc. Nếu cần đổi chính sách giá trị thiếu, điều chỉnh có kiểm soát cả validator/import/schema/giao diện.

Catalog `MOCK_HEADPHONES` trong `public/js/core/mock-data.js` chỉ là dữ liệu mô phỏng. Server dùng catalog này để khởi tạo SQLite demo lần đầu và giữ `data_origin=simulated`; seed không ghi đè mã đã có. Importer cục bộ chỉ dùng catalog khi được chọn rõ bằng `--include-demo-products`.

### Users và Ratings

- Users: `user_id`, `data_origin`. `U001…` là hồ sơ trong bộ nghiên cứu; không phải email hay tài khoản đăng nhập.
- Ratings: `user_id`, `product_id`, `rating`, `timestamp`, `updated_at`. Mã phải tồn tại ở Users/Products; `updated_at` để trống cho rating mới và được đặt khi cập nhật.
- Seed công khai trong `data/demo/` chỉ gồm `user_id`, tên hiển thị mô phỏng, `data_origin` và các trường ratings cần cho giao diện. Không đóng gói email, mật khẩu hoặc password hash; hồ sơ seed không phải tài khoản đăng nhập.
- Điểm thực là số nguyên 1–5. Ô chưa đánh giá để trống; không biến thành 0 sao.
- Mỗi cặp user–product có một đánh giá hiện hành. Chức năng cập nhật sửa rating/timestamp và ghi `updated_at`, không tạo nhiều dòng cùng cặp. Lịch sử là danh sách sản phẩm đã đánh giá, chưa bao gồm nhật ký mọi lần sửa điểm.
- Khi người dùng xóa đánh giá của chính họ, bản ghi Ratings bị xóa và hành động được lưu độc lập trong `Rating_Deletion_Audit` cùng tài khoản, hồ sơ, sản phẩm, số sao và thời điểm xóa.
- Timestamp đầu vào nhận chuỗi `YYYY-MM-DD HH:mm:ss` hoặc ISO 8601; importer giữ nguyên chuỗi, chưa suy diễn múi giờ nguồn. Khi triển khai ghi từ website cần chốt UTC ISO 8601; không gán múi giờ giả cho dữ liệu cũ.
- Không cấp mã bằng số dòng. ID mới không được đổi hoặc tái sử dụng sau khi xóa.
- `DEMO_NEW`, `DEMO_1R`, `DEMO_3R` là mã kịch bản, không nhập làm user nghiên cứu.

### Tài khoản và ánh xạ

Migration dự kiến gồm Accounts (`account_id`, `email`, `password_hash`, `full_name`, `created_at`) và User_Account_Mapping (`account_id`, `user_id`). Một account liên kết tối đa một profile; một profile không liên kết nhiều account.

`account_id` dùng `ACC_<UUID>`, độc lập `Uxxx`. Mỗi lần đăng ký website tạo hồ sơ `WEB_<UUID>` mới, `data_origin=website`, cùng account và mapping trong một transaction. Không lấy user_id/account_id do browser gửi để chọn hoặc ghép hồ sơ. Tài khoản đăng ký website không được gán vào user mô phỏng có lịch sử sẵn. **Ngoại lệ có giới hạn:** importer CSV cục bộ được chỉ định có thể tạo Account từ CSV và ánh xạ tới `Users.user_id` hiện hành có cùng mã nguồn (ví dụ `U001`); mã không được đổi, dòng đã tồn tại không được ghi đè, và toàn bộ users/accounts/mappings/ratings phải ghi trong một transaction. Đây không phải chức năng gán hồ sơ thủ công hay thay đổi luồng đăng ký website. Tập Train/Validation/Test được giữ ngoài dữ liệu vận hành và không tự thay đổi khi có tài khoản mới.

Session đã triển khai. API lấy `accountId` từ session đã xác minh, tra ánh xạ để xử lý rating/history/recommendation. Không tin `user_id` hoặc `account_id` do browser gửi để chọn danh tính. Chỉ lưu mật khẩu băm; phản hồi không chứa mật khẩu hoặc mã băm.

## 6. API và xử lý lỗi

Phản hồi thành công: `{ "success": true, "data": ... }`, có thể có `meta`. Lỗi: `{ "success": false, "error": { "code": "...", "message": "..." } }`.

| Phương thức và đường dẫn | Hợp đồng | Trạng thái khung |
| --- | --- | --- |
| `GET /api/health` | Tình trạng máy chủ/SQLite và capabilities | Hoạt động |
| `GET /api/products?q=...` | `data` là mảng Products kèm `rating_count` và `average_rating` tổng hợp từ Ratings (0 và `null` nếu chưa có đánh giá); `meta.total`; q tối đa 100 ký tự | Hoạt động; lần chạy đầu nạp catalog và ratings mô phỏng |
| `GET /api/products/:productId` | Một Products; 400 mã sai, 404 không tồn tại | Hoạt động |
| `GET /api/auth/me` | `{authenticated,user,authentication_implemented}`; user công khai có `account_id`, `user_id`, `email`, `full_name`, `created_at` | Trả trạng thái phiên thật; capability true |
| `POST /api/auth/register` | `{full_name,email,password,confirm_password}` | Hoạt động: đăng ký 201, đăng nhập 200; dữ liệu sai 400 |
| `POST /api/auth/login` | `{email,password}` | Hoạt động: đăng ký 201, đăng nhập 200; dữ liệu sai 400 |
| `POST /api/auth/logout` | Session hiện tại | Thu hồi phiên, xóa cookie; 200 kể cả khi chưa đăng nhập |
| `GET /api/ratings/me` | Lịch sử rating của session hiện tại: mã/tên/thương hiệu/ảnh sản phẩm, rating, timestamp, updated_at | 401 nếu chưa đăng nhập; trang `/history.html` đọc dữ liệu thật |
| `PUT /api/ratings/:productId` | Body chỉ `{rating}` | 401 nếu chưa đăng nhập; hoạt động nếu đã đăng nhập |
| `DELETE /api/ratings/:productId` | Xóa đánh giá của hồ sơ đang ánh xạ với session và ghi audit trong cùng transaction | 401 nếu chưa đăng nhập; 404 nếu đánh giá đó không tồn tại |
| `GET /api/ratings/:productId` | Tóm tắt, phân phối sao, danh sách `{user_id,full_name,rating,timestamp,updated_at,is_current_user}` và `current_rating` của phiên nếu đã đăng nhập | Hoạt động |
| `GET /api/recommendations` | Gợi ý của session hiện tại | 401 nếu chưa đăng nhập; 501 nếu đã đăng nhập, điều phối chưa có |

Không thêm `user_id` hoặc tham số thuật toán vào yêu cầu giao diện. Payload `user` chỉ chứa định danh và thông tin hiển thị cần thiết, không chứa mật khẩu. Lịch sử trả mã sản phẩm, thông tin hiển thị, rating và timestamp từ dữ liệu SQLite thật.

Đầu ra gợi ý dự kiến: `data: {status,items}`, mỗi item gồm trường sản phẩm cần hiển thị, `reason`, `rank`. `status` dùng `personalized`, `fallback` hoặc `insufficient_history`; lỗi mạng/server dùng HTTP error, không giả thành thiếu lịch sử. Danh sách trả tối đa 5 sản phẩm, không thêm trùng để đủ số lượng.

`400` dữ liệu sai, `401` chưa đăng nhập/sai thông tin xác thực, `403` nguồn yêu cầu không hợp lệ, `409` email đã dùng hoặc hồ sơ chưa sẵn sàng, `429` quá nhiều yêu cầu tài khoản, `404` không tìm thấy, `501 NOT_IMPLEMENTED` phần chưa triển khai, `500` lỗi nội bộ. Không trả stack trace, SQL hoặc dữ liệu mật khẩu. Không dùng 200 kèm thông báo thành công cho thao tác chưa thực hiện.

## 7. Thuật toán và hợp đồng điểm

Các module trong `src/recommendation/` nhận dữ liệu được truyền vào. Không đọc HTTP session, DOM, SQLite hoặc tập Test từ bên trong module.

| Module | Hàm khung | Đầu vào/chức năng cần triển khai |
| --- | --- | --- |
| `feature-encoder.js` | `encodeProducts(products, options)` | Vector cùng thứ tự 7 chiều |
| `cbf.js` | `scoreContentBased({userId,products,ratings,config})` | Hồ sơ từ rating tích cực; Cosine từng ứng viên |
| `ubcf.js` | `scoreCollaborative({userId,products,ratings,config})` | Pearson, láng giềng và dự đoán |
| `score-normalizer.js` | `normalizeScores(scores)` | Chuẩn hóa điểm, giữ thiếu điểm riêng |
| `hybrid.js` | `combineHybridScores({cbfScores,ubcfScores,alpha})` | Kết hợp điểm đã chuẩn hóa |
| `fallback.js` | `getFallbackRecommendations({products,ratings,excludeIds,limit})` | Dự phòng theo dữ liệu được phép dùng |
| `ranker.js` | `rankRecommendations({scores,excludedProductIds,limit})` | Lọc, phân định hòa, Top-N |
| `reason-builder.js` | `buildReason({product,evidence,method})` | Lý do từ bằng chứng thật |

Đầu ra điểm module dự kiến `{user_id,method,status,scores}`; mỗi phần tử scores có `{product_id,score,status,evidence}`. `score` là số hữu hạn hoặc null khi thiếu; trạng thái module không thay cho trạng thái HTTP. Cần chốt tên trạng thái chi tiết trong PR triển khai, đồng thời cập nhật bên gọi.

CBF dùng kiểu đeo 3 chiều, kết nối Bluetooth/Wired 2 chiều, ANC 1 chiều và giá Min-Max 1 chiều. Hồ sơ là trung bình vector có trọng số sao từ các đánh giá >=4; không có rating tích cực thì chưa có hồ sơ. Ảnh/màu/microphone không tự đưa vào vector.

UBCF dùng Pearson trên tập sản phẩm chung, số chung tối thiểu m, tối đa k láng giềng tương đồng dương đã đánh giá sản phẩm cần dự đoán. Thiếu láng giềng không sinh điểm giả. Điểm dự đoán không ghi ngược thành rating thực.

Trước Hybrid, chuẩn hóa điểm riêng từng phương pháp trên tập ứng viên của người dùng. Theo phương án hiện tại, các điểm bằng nhau được gán điểm chuẩn hóa 0; giữ null riêng. Kết hợp `alpha*CBF + (1-alpha)*UBCF`; chỉ một phương pháp có điểm thì dùng điểm chuẩn hóa của phương pháp đó. Chỉ khi không có kết quả cá nhân hóa mới dùng dự phòng. Có 1–4 kết quả thì trả đúng số đó, không chèn dự phòng cho đủ 5. Quy tắc dự phòng triển khai để nhóm rà soát: trung bình rating giảm dần, số lượt giảm dần, mã tăng dần; chỉ dùng lịch sử được phép và không thêm sản phẩm chưa có rating. Xem [hợp đồng Hybrid](hybrid.md).

CBF/UBCF phải cung cấp điểm cho toàn bộ ứng viên hợp lệ khi phục vụ Hybrid, không cắt mỗi danh sách còn Top-5 trước khi kết hợp. Lọc sản phẩm đã đánh giá và trùng, áp dụng quy tắc hòa ổn định rồi lấy tối đa 5. Không hiển thị điểm ranking thành sao đánh giá, không suy diễn lời giải thích từ hành vi mua hàng chưa thu thập.

Mã hóa đặc trưng và CBF đã triển khai độc lập, xem [hợp đồng CBF](cbf.md) về trạng thái và evidence. Ranker và reason-builder đã triển khai độc lập. Chuẩn hóa, Hybrid, dự phòng và hàm ghép thuần đã triển khai độc lập; xem [hợp đồng Hybrid](hybrid.md). UBCF và service/API gợi ý vẫn chưa hoàn tất. Chưa có kết quả thực nghiệm chính thức; không coi kiểm thử module là nghiệm thu website.

## 8. Vận hành, demo và thực nghiệm

- `data/raw`: bản gốc; không sửa để phục vụ một kết quả mong muốn.
- `data/processed`: bản làm sạch có ghi nhận quy tắc, loại bỏ và nguồn gốc.
- `data/splits`: Train/Validation/Test riêng; không tự chia lại vì đã có tệp.
- `data/demo`: seed catalog/ratings mô phỏng được đóng gói để mọi bản clone hiển thị cùng dữ liệu; tên hồ sơ chỉ dùng để hiển thị, không chứa email/mật khẩu.
- `data/runtime`: SQLite trên từng máy, được Git bỏ qua; khởi tạo từ migration và seed trong `data/demo`.

Không gộp toàn bộ Ratings vào phép tính khi đang đánh giá Test. Không tạo profile, tính láng giềng hoặc chọn trọng số từ đánh giá giữ lại. Chọn tham số bằng Validation, chốt cấu hình rồi đánh giá Test. So sánh ba phương pháp trên cùng điều kiện, cùng tập ứng viên và quy tắc lọc.

Lưới alpha/k/m trong `experiments/config.js` chỉ là đề xuất. Trước chạy cần chốt điều kiện người dùng, nhãn phù hợp, mẫu số Precision@5/Recall@5 khi dưới 5 kết quả hoặc không có nhãn phù hợp. Tách chất lượng thuật toán khỏi mức dùng fallback; không tính sản phẩm dự phòng thành thành tích của phương pháp đơn lẻ.

Kết quả cần lưu cấu hình, phiên bản dữ liệu/mã, số người dùng hợp lệ và thời gian theo cùng phạm vi đo. Dữ liệu mô phỏng chỉ hỗ trợ kết luận trong phạm vi mô phỏng. Nếu rating được sinh từ thuộc tính CBF, ghi rõ sự phụ thuộc đó khi phân tích.

## 9. Cấu hình và thư viện

Giữ `.env.example` làm mẫu; `.env`, CSV nguồn có thông tin tài khoản và SQLite runtime không commit. Seed demo đã được làm sạch, chỉ có hồ sơ định danh mô phỏng và ratings. Phiên ngẫu nhiên lưu bản băm trong Account_Sessions; xem [hợp đồng tài khoản](authentication.md). Chỉ một điểm kết nối SQLite được dùng chung. Migration đã áp dụng không sửa trực tiếp; thêm tệp SQL có số thứ tự tiếp theo. `db:init` không xóa bảng hay reset dữ liệu.

Khi bổ sung thư viện, giải thích nhu cầu, cập nhật cả `package.json` và lockfile, kiểm tra cài lại bằng `npm ci`. Không thêm dependency chỉ để thực hiện chức năng đã có sẵn trong Node/Bootstrap.

## 10. Kiểm tra và trạng thái hoàn thành

Kiểm tra hành vi quan trọng: quyền tài khoản, đánh giá hợp lệ/đúng sản phẩm, trùng và khóa ngoại, lọc sản phẩm đã đánh giá, thiếu dữ liệu, chỉ số nghiên cứu. Dữ liệu trong `tests/` chỉ là fixture tổng hợp.

`npm run check` kiểm tra cú pháp và liên kết tài liệu; `npm test` kiểm tra API/dữ liệu/ranh giới khung. Khi triển khai auth hoặc thuật toán, thay các kiểm thử “chưa triển khai” bằng kiểm thử hành vi thực tế, cập nhật capabilities tại `/api/health`, giao diện và bảng trạng thái README cùng PR.

Hoàn thành chức năng nghĩa là có mã, kết nối đúng hợp đồng, kiểm tra được và mô tả đúng giới hạn. Tệp có sẵn hoặc form hiển thị chưa đủ để xem chức năng đã hoạt động.
