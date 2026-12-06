# Hệ thống gợi ý tai nghe cá nhân hóa

Xây dựng và đánh giá hệ thống gợi ý sản phẩm tai nghe cá nhân hóa trên website thương mại điện tử bằng phương pháp Hybrid Recommendation.

Ứng dụng dùng SQLite runtime riêng trên từng máy. Khi khởi chạy lần đầu, catalog mô phỏng cùng hồ sơ và đánh giá mô phỏng được nạp tự động để người clone dự án có thể xem giao diện và điểm đánh giá ngay. Gói seed chỉ chứa ID hồ sơ và dữ liệu ratings; không chứa email, mật khẩu, password hash hay tài khoản đăng nhập mẫu.

## Tài liệu cần đọc

- [CONTRIBUTING.md](CONTRIBUTING.md): cách cộng tác, tên nhánh, commit, Pull Request và bàn giao.
- [Quy ước dự án](docs/PROJECT_CONVENTIONS.md): kiến trúc, dữ liệu, API, giao diện, thuật toán và ranh giới thực nghiệm.

## Công nghệ

- HTML, CSS, JavaScript ES Modules; Bootstrap được cài qua npm, không phụ thuộc CDN.
- Node.js, Express; giao diện và API chạy cùng máy chủ.
- SQLite qua module tích hợp `node:sqlite`, không cần cài SQL Server hoặc biên dịch driver ngoài.
- `node:test` để kiểm tra; `csv-parse` để nhập CSV đúng định dạng.

## Yêu cầu môi trường

- Node.js 24.13 trở lên trong nhánh 24, hoặc Node.js 26. Khuyến nghị thống nhất Node.js 24 cho nhóm; `.nvmrc` đặt giá trị `24`.
- npm đi kèm Node.js, Git và VS Code. Có thể sử dụng GitHub Desktop để quản lý nhánh.
- Khung đã vượt qua 13 kiểm thử cục bộ trên cả Node.js 24.22.3 và 26.13.1. Workflow GitHub Actions tiếp tục kiểm tra trên Node.js 24 và 26; xem kết quả thực tế ở tab Actions.
- Một số phiên bản Node.js có thể hiện cảnh báo trạng thái thử nghiệm của `node:sqlite`; không cần cài thêm package tên `sqlite` để xử lý cảnh báo đó.

## Chạy lần đầu trên Windows

Clone repository bằng GitHub Desktop, sau đó mở đúng thư mục chứa `package.json` trong VS Code. Mở Terminal tại thư mục đó:

```powershell
node --version
npm --version
npm ci
Copy-Item .env.example .env
npm run db:init
npm run dev
```

Chỉ chạy `Copy-Item` khi chưa có `.env`, để giữ cấu hình riêng đang sử dụng. Khi chạy `npm ci`, các thư viện được cài đúng theo `package-lock.json`.

Mở [http://127.0.0.1:3000](http://127.0.0.1:3000). API kiểm tra: [http://127.0.0.1:3000/api/health](http://127.0.0.1:3000/api/health).

`npm run db:init` và lần chạy server đầu tiên tự nạp catalog mô phỏng, 500 hồ sơ có tên hiển thị và 6.694 ratings vào SQLite runtime. Seed chạy một lần, không ghi đè dữ liệu đã có. Dữ liệu seed không tạo tài khoản đăng nhập; đăng ký mới vẫn hoạt động bình thường.

Trên macOS/Linux, thay bước sao chép bằng `cp .env.example .env`. Dừng máy chủ bằng `Ctrl+C`.

Không mở HTML bằng `file://` hoặc chạy một Live Server riêng: giao diện cần các API và tài nguyên Bootstrap do Express cung cấp.

## Cấu hình

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Địa chỉ máy chủ cục bộ |
| `PORT` | `3000` | Cổng chạy website |
| `DB_PATH` | `data/runtime/headphones.sqlite` | Tệp SQLite, tính từ gốc dự án |
| `SESSION_TTL_SECONDS` | `28800` | Thời hạn phiên tuyệt đối, mặc định 8 giờ |
| `APP_ORIGIN` | Không đặt khi chạy cục bộ | Origin công khai HTTP(S) khi triển khai sau reverse proxy, không kèm đường dẫn |
| `NODE_ENV` | `development` | `production` bật cookie Secure và tiền tố `__Host-` |

Các lệnh chạy website và cơ sở dữ liệu tự đọc `.env` nếu có. Không có `.env` vẫn chạy được với mặc định. Nếu cổng bận, đổi `PORT` rồi khởi động lại. Không đặt SQLite trong `public/`.

## Trạng thái chức năng

| Thành phần | Bản khung hiện tại |
| --- | --- |
| Express, SQLite, migration, health | Hoạt động; khởi tạo lại không xóa dữ liệu |
| Nhập dữ liệu | CSV/JSON có kiểm tra, transaction và hoàn tác khi lỗi |
| Danh mục, tìm kiếm, lọc, sắp xếp, phân trang và chi tiết | Đọc SQLite; lần khởi chạy đầu tự nạp catalog mô phỏng và ratings seed |
| Ảnh | Có ảnh thay thế tự tạo; không gán ảnh thật cho model mô phỏng |
| Đăng ký, đăng nhập, đăng xuất | Hoạt động với SQLite, mật khẩu scrypt và phiên phía máy chủ; giao diện mở theo capability thật |
| Lịch sử, lưu đánh giá | Hoạt động bằng phiên đăng nhập; cập nhật một cặp user–product bằng khóa hiển thị hiện hành |
| Gợi ý | Chưa đăng nhập: `401 AUTH_REQUIRED`; đã đăng nhập: `501 NOT_IMPLEMENTED` cho điều phối còn thiếu |
| Mã hóa đặc trưng và CBF | Đã triển khai độc lập; trả điểm thô cho toàn bộ ứng viên hợp lệ, chưa nối website |
| Lọc, xếp hạng và lý do | Đã triển khai độc lập; chưa nối bộ điều phối |
| Chuẩn hóa, Hybrid và dự phòng | Đã triển khai module thuần và ghép với CBF/ranker; chưa nối website, xem [hợp đồng Hybrid](docs/hybrid.md) |
| UBCF | Chưa triển khai, ném `NotImplementedError` |
| Thực nghiệm, chỉ số, chọn trọng số | Chưa triển khai; không sinh kết quả giả |

Các trang gồm danh mục (`/`), chi tiết (`/product-detail.html?id=HP001`), đăng ký, đăng nhập, lịch sử và gợi ý. Không có màn hình chọn thuật toán hay chỉnh trọng số cho người dùng.

## Module CBF

Xem [hợp đồng CBF](docs/cbf.md). CBF dùng ES Modules tại `src/recommendation/`, nhận dữ liệu truyền vào và trả `scores` cho toàn bộ ứng viên; chưa tạo gợi ý hoàn chỉnh trên website. Bộ 150 bản ghi tại `tests/fixtures/cbf-products.json` được giữ từ đóng góp ban đầu để kiểm tra tương thích, không được coi là bộ dữ liệu vận hành/nghiên cứu đã nghiệm thu hoặc kết quả thực nghiệm. Chạy `node --test tests/cbf.test.js` để kiểm tra.

## Nhập dữ liệu danh mục

Bản khung không đóng gói bộ dữ liệu nghiên cứu và không tự tải dữ liệu từ Google Drive. Sau khởi tạo, danh mục rỗng là trạng thái đúng.

Chuẩn bị CSV có tiêu đề hoặc JSON là mảng bản ghi theo [hợp đồng dữ liệu](docs/PROJECT_CONVENTIONS.md#5-dữ-liệu-và-định-danh). Giữ tệp gốc trong `data/raw/`, đặt bản đã xử lý vào `data/processed/`. Ví dụ, khi đã có các tệp tương ứng:

```powershell
npm run db:import -- --kind products --file data/processed/products.csv
npm run db:import -- --kind users --file data/processed/users.csv
npm run db:import -- --kind ratings --file data/processed/ratings.csv
```

Thứ tự: sản phẩm và người dùng trước, đánh giá sau. Không nhập Train/Validation/Test hoặc mã kịch bản `DEMO_*` vào dữ liệu vận hành theo cách làm thay đổi thực nghiệm.

Importer không cập nhật đè bản ghi đã có. Một dòng trùng khóa, thiếu trường, sai kiểu hoặc sai tham chiếu làm toàn bộ lô được hoàn tác. Không sửa ID để né lỗi trùng; thống nhất cách cập nhật dữ liệu trước khi nhập lại.

### Nhập tài khoản và đánh giá từ hai CSV cục bộ

Importer riêng nhận `users_dataset_simulated.csv` với đúng tiêu đề `user_id,user_name,email,password` và `rating_dataset.csv` với đúng tiêu đề `user_id,product_id,rating,timestamp`. Hai tệp này không kèm danh mục sản phẩm. Nếu ratings tham chiếu các mã HP trong danh mục minh họa, có thể yêu cầu rõ importer dùng 150 bản ghi `MOCK_HEADPHONES` đang có trong `public/js/core/mock-data.js`:

```powershell
npm run db:import:local -- --users-file "C:\Users\laptop\Downloads\users_dataset_simulated.csv" --ratings-file "C:\Users\laptop\Downloads\rating_dataset.csv" --include-demo-products --dry-run
```

`--include-demo-products` chỉ dùng đúng catalog minh họa hiện có; không biến dữ liệu này thành dữ liệu sản phẩm thật, không sửa catalog hoặc CSV nguồn, và gắn `data_origin=simulated` cho mọi sản phẩm nhập. Không bật tùy chọn này nếu không chủ định nhập catalog mô phỏng đó.

Kết quả chỉ chứa số lượng tổng hợp và số lỗi theo nhóm; không in email, mật khẩu, dòng CSV hoặc giá trị trường. Dry-run mở SQLite ở chế độ chỉ đọc, không tạo DB, gọi `db:init` hay áp dụng migration. Nó yêu cầu schema tài khoản/dữ liệu đã có sẵn; nếu không, cần dừng và xử lý schema riêng. Chỉ sau khi người dùng cho phép riêng mới chạy lại với cả `--write` và `--include-demo-products`; importer kiểm tra lại và ghi Products, Users, Accounts, ánh xạ cùng Ratings trong một transaction hoặc rollback toàn bộ. Không chạy chế độ ghi trước khi được xác nhận.

Mã `user_id` từ CSV được giữ nguyên và được dùng làm cả `Users.user_id` lẫn đích ánh xạ tài khoản; đây là ngoại lệ dành riêng cho importer cục bộ, không đổi luồng đăng ký website. Email phải duy nhất, mật khẩu tuân theo giới hạn đăng ký hiện hành và được băm bằng scrypt. Rating phải là số nguyên 1–5, timestamp hợp lệ, sản phẩm phải tồn tại trong SQLite hoặc catalog mô phỏng được chọn; không được trùng người dùng–sản phẩm hoặc xung đột với bản ghi SQLite. Sản phẩm có mã đã tồn tại gây lỗi, không ghi đè. Không sửa tệp CSV nguồn.

### Dữ liệu demo được đóng gói cùng dự án

`data/demo/users.csv` chỉ chứa `user_id`, tên hiển thị mô phỏng và `data_origin`; `data/demo/ratings.csv` chứa `user_id`, `product_id`, `rating` và `timestamp`. Tên hiển thị được dùng trong danh sách người đánh giá, không tạo tài khoản đăng nhập. Không đưa email, mật khẩu, password hash, tài khoản hoặc SQLite runtime vào các tệp này. Catalog lấy từ `MOCK_HEADPHONES` và được gắn `data_origin=simulated`.

Server và `npm run db:init` nạp catalog, hồ sơ và ratings trong một transaction ở lần đầu của mỗi SQLite runtime. Các bản ghi trùng khóa được giữ nguyên, không ghi đè; migration đánh dấu seed đã chạy để lần khởi động sau không khôi phục những ratings người dùng đã xóa. Có thể chạy lại `npm run db:demo`; lệnh này cũng không ghi đè dữ liệu.

Ảnh sản phẩm đặt trong `public/assets/images/products/`; ví dụ đường dẫn lưu trong dữ liệu là `/assets/images/products/HP001_01.jpg`. Thiếu ảnh thì giữ trống; giao diện dùng ảnh thay thế. `source_url` chỉ là nguồn thông tin thực sự đã kiểm tra, không điền URL giả.

## Cấu trúc chính

```text
public/                       HTML và tài nguyên giao diện
  css/                        CSS chung và từng khu vực
  js/core/                    Gọi API, trạng thái tài khoản, định dạng
  js/components/              Header, thẻ sản phẩm, đánh giá, danh sách gợi ý
  js/pages/                   Xử lý riêng từng trang
src/
  server.js                   Mở cổng máy chủ
  app.js                      Lắp ghép middleware, route và static files
  config/                     Môi trường, session, cấu hình gợi ý
  routes/                     Đường dẫn API
  controllers/                Nhận yêu cầu, trả phản hồi
  services/                   Nghiệp vụ và điều phối
  repositories/               Truy vấn SQLite
  recommendation/             Các bước thuật toán độc lập
  validators/                 Kiểm tra đầu vào
  middleware/                 Kiểm tra đăng nhập, lỗi
  db/                         Migration, kết nối, khởi tạo, nhập dữ liệu
data/{raw,processed,splits,demo,runtime}/
experiments/                  Bộ chạy và module thực nghiệm
tests/                        Kiểm tra hành vi và ranh giới dữ liệu
scripts/                      Kiểm tra cú pháp, tài liệu
docs/PROJECT_CONVENTIONS.md    Quy ước kỹ thuật
CONTRIBUTING.md               Quy trình cộng tác
```

Xem mô tả trách nhiệm và những tệp cần bắt đầu trong tài liệu quy ước. Không cần tạo một ứng dụng Express khác cho từng chức năng.

## Các lệnh

| Lệnh | Mục đích |
| --- | --- |
| `npm run dev` | Máy chủ tự chạy lại khi mã backend thay đổi |
| `npm start` | Chạy máy chủ thông thường |
| `npm run db:init` | Tạo thư mục runtime, áp dụng migration và nạp seed mô phỏng lần đầu |
| `npm run db:import -- --kind ... --file ...` | Nhập CSV/JSON, không ghi đè bản ghi |
| `npm run db:import:local -- ... --include-demo-products --dry-run` | Kiểm tra CSV tài khoản/đánh giá cùng catalog mô phỏng đã chọn ở chế độ chỉ đọc |
| `npm run check` | Kiểm tra cú pháp JS và liên kết tài liệu nội bộ |
| `npm test` | Kiểm tra API, ràng buộc dữ liệu và phần chưa triển khai |
| `npm run db:demo` | Nạp seed mô phỏng vào SQLite nếu chưa được nạp |
| `npm run experiment` | Chưa triển khai; chưa tạo số liệu |
| `npm run experiment:tune` | Chưa triển khai; chưa lựa chọn trọng số |

`alpha=0.5`, các giá trị láng giềng và lưới thử trong cấu hình chỉ là đề xuất ban đầu, không phải kết quả tối ưu. Không sử dụng chúng để viết kết luận nghiên cứu.

## Tài khoản và phiên đăng nhập

Xem [hợp đồng tài khoản](docs/authentication.md). Chạy Express, mở `/register.html`, tạo tài khoản rồi đăng nhập tại `/login.html`. Đăng ký tạo tài khoản nhưng không tự đăng nhập. Sau khi đăng nhập, thanh điều hướng hiển thị tên và nút Đăng xuất; tải lại trang vẫn nhận đúng phiên.

Mỗi lần đăng ký website có mã `ACC_<UUID>` và hồ sơ mới `WEB_<UUID>` với `data_origin=website`. Không tự gán tài khoản đăng ký vào `U001…` của dữ liệu nghiên cứu, không thêm đánh giá giả; tài khoản website mới có lịch sử rỗng. Ngoại lệ duy nhất là importer cục bộ được mô tả ở trên: nó tạo tài khoản dựa trên CSV và ánh xạ tới `Users.user_id` cùng ID nguồn để nhập bộ users/ratings đã được chỉ định. Cường cần dùng `req.session.accountId`, tra ánh xạ để viết nghiệp vụ đánh giá/lịch sử; không lấy danh tính từ body/query.

Migration `003-account-sessions.sql` được áp dụng tự động khi khởi động hoặc `npm run db:init`; không xóa dữ liệu cũ. Phiên nằm trong SQLite của từng máy, chỉ lưu bản băm token; cookie HttpOnly/SameSite=Lax, Secure ở production. Không cần SESSION_SECRET: mã phiên được tạo ngẫu nhiên và kiểm tra với kho phiên phía máy chủ. Đăng nhập lại thay phiên hiện tại; đăng xuất thu hồi phiên đó. Một tài khoản có thể đăng nhập trên trình duyệt khác bằng phiên riêng.

Biểu mẫu vẫn khóa trong khi kiểm tra dịch vụ hoặc khi không kết nối được backend. Không có localStorage giả đăng nhập. API giới hạn tổng 30 yêu cầu đăng ký/đăng nhập mỗi IP trong 5 phút trên một tiến trình; lỗi 429 có Retry-After. Đây là giới hạn cho bản chạy một máy chủ; khi mở rộng nhiều tiến trình cần kho giới hạn dùng chung.

Nếu chạy sau reverse proxy HTTPS, đặt NODE_ENV=production và APP_ORIGIN bằng origin HTTPS công khai. Không chạy production bằng HTTP vì trình duyệt sẽ không gửi cookie Secure. Bản cục bộ tiếp tục dùng http://127.0.0.1:3000. Không có chức năng xác minh email, quên mật khẩu hoặc gán tài khoản thật vào user mô phỏng trong phạm vi lần này.

## Bắt đầu đóng góp

Đọc [quy trình cộng tác](CONTRIBUTING.md), cập nhật `main` và tạo nhánh theo chức năng. Khi kiểm tra một phần chưa có nghiệp vụ, trạng thái `401/501` là ranh giới khung đã công bố; thay bằng hành vi thực tế và kiểm thử tương ứng khi triển khai.

## Xem thử giao diện danh mục

Sau khi chạy Express, mở `http://127.0.0.1:3000/?demo=1` để kiểm tra giao diện bằng 150 bản ghi minh họa. Chế độ này được ghi rõ trên giao diện và không nhập dữ liệu vào SQLite. Tài khoản đã đăng nhập có thể thử chọn/cập nhật sao; lựa chọn demo chỉ lưu trong `sessionStorage` của tab hiện tại, không được tính là dữ liệu thật. Mở “Lịch sử đánh giá” từ điều hướng trong cùng tab demo để xem các rating của tài khoản tại `/history.html?demo=1`. Khách chỉ thấy lời mời đăng nhập. Liên kết từ thẻ sản phẩm giữ tham số `demo=1` khi mở trang chi tiết. Không coi giá và dữ liệu minh họa là dữ liệu thương mại đã xác minh.

Đường dẫn mặc định `/` và trang chi tiết không có `demo=1` chỉ đọc API thật; API rỗng, lỗi mạng hoặc 404 không tự chuyển sang mẫu. CSS thẻ sản phẩm nằm trong `components.css` để trang gợi ý có thể dùng chung.

## Khắc phục nhanh

- Không tìm thấy `node:sqlite`: kiểm tra phiên bản Node.js đang được terminal sử dụng và mở lại terminal sau khi cài Node.
- Không tìm thấy Express/Bootstrap: chạy `npm ci` tại gốc repository.
- Danh mục rỗng: kiểm tra đã nhập Products vào đúng `DB_PATH` chưa; khởi tạo không tự thêm dữ liệu.
- Lỗi nhập CSV: đối chiếu tên cột, ID, giá trị trống và thứ tự nhập; cả lô được hoàn tác nên không có phần nhập dở.
- API trả `401/501`: chưa đăng nhập trả 401; nghiệp vụ gợi ý điều phối vẫn trả 501; đánh giá hoạt động với session thật.
- API tài khoản trả `429`: đợi theo Retry-After; không bấm gửi lặp liên tục.
- Mất phiên khi đổi 127.0.0.1 sang localhost là bình thường vì cookie thuộc host khác nhau.
- Tài khoản không có trong Users U001… là đúng: hồ sơ website có tiền tố WEB_.
- Không sửa trực tiếp migration đã áp dụng: bổ sung migration tiếp theo và hướng dẫn cập nhật.
