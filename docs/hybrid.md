# Chuẩn hóa, Weighted Hybrid và dự phòng

Các hàm thuần nhận dữ liệu từ bên gọi, không đọc DB, session, tệp split hoặc mạng. Phần này thuộc Huy, dùng nguyên CBF của Kim Anh, ranker và reason-builder của Quyên. Không sửa thuật toán của các thành viên. UBCF, service/API gợi ý và nhập dữ liệu vẫn còn phần chưa triển khai.

## 1. Chuẩn hóa và kết hợp

`normalizeScores(scores)` nhận mảng `{product_id,score,status?,evidence?}`, trả mảng mới cùng thứ tự với `raw_score`, `score`, `status`. Điểm số phải hữu hạn hoặc `null`; dữ liệu sai/trùng ID bị từ chối. Min-Max thực hiện riêng mỗi phương pháp trên tập ứng viên hợp lệ của một người dùng. Cùng điểm hoặc một điểm duy nhất → 0, không phải thiếu điểm. `null` giữ nguyên. Không làm tròn hoặc cắt Top-5 trước khi kết hợp.

`combineHybridScores({cbfScores,ubcfScores,alpha})` nhận hai mảng đã chuẩn hóa [0,1] hoặc null. Trả toàn bộ hợp mã sản phẩm, thứ tự mã tăng dần; chưa xếp hạng. Có cả hai điểm: `alpha*CBF+(1-alpha)*UBCF`. Chỉ có một điểm: dùng toàn bộ điểm chuẩn hóa đó, kể cả 0. Cả hai thiếu: score=null, status=missing_score. Alpha bắt buộc là số hữu hạn trong [0,1].

Quy tắc thiếu một phía vẫn áp dụng ở alpha=0/1; do đó hai đầu alpha không thay thế phép chạy CBF/UBCF riêng khi nghiên cứu có missing score. Muốn đo phương pháp riêng, gọi module riêng theo protocol chung.

Đầu ra có `{product_id,score,status,method,cbf_score,ubcf_score,alpha,evidence,component_evidence}`. method là hybrid/cbf/ubcf hoặc null theo nguồn có điểm. evidence phẳng tương thích reason-builder; giữ bằng chứng từng nguồn trong component_evidence, không gộp đè các trường tùy ý. Khi alpha=0 hoặc 1, không dùng bằng chứng của thành phần có trọng số 0 để giải thích kết quả hai phía. Điểm ranking không phải sao của người dùng.

## 2. Dự phòng — quy tắc triển khai cần nhóm rà soát

Docs trước đó chưa chốt tiêu chí xếp hạng cụ thể. Bản này triển khai: trung bình rating giảm dần → số lượt rating giảm dần → product_id tăng dần. Không gọi sản phẩm là phổ biến hay bán chạy. Một rating hợp lệ đã tạo được bằng chứng; chưa có ngưỡng tối thiểu số lượt hoặc làm trơn Bayesian. Đó là giới hạn của quy tắc và có thể cần điều chỉnh sau khi nhóm rà soát. Chưa có bằng chứng quy tắc này tối ưu.

`getFallbackRecommendations({products,ratings,excludeIds=[],limit=5})` nhận danh mục hợp lệ, lịch sử được phép, ID đã đánh giá và giới hạn. Trả `{method:'fallback',status,fallback_used,items}`. Bên gọi phải truyền mọi ID người dùng đã đánh giá vào excludeIds. Không có userId trong hàm này nên hàm không tự suy ra tài khoản.

Chỉ lấy sản phẩm trong danh mục đã có rating hợp lệ và chưa bị loại. Mỗi cặp user-product tối đa một dòng, rating nguyên 1–5; dòng sai hoặc tham chiếu ngoài danh mục báo lỗi. Không tự sửa dữ liệu, không lặp sản phẩm cho đủ số lượng, không thêm sản phẩm chưa có rating. Không có kết quả → status=insufficient_history, fallback_used=false. Có kết quả → status=fallback, fallback_used=true.

Mỗi item có product_id, score bằng trung bình rating quan sát, method=fallback, evidence={average_rating,rating_count}, rank và lý do chung của reason-builder. score dự phòng nằm trên thang 1–5, chỉ để xếp trong danh sách dự phòng; không trộn với điểm Hybrid [0,1] hoặc hiển thị như rating người dùng hiện tại.

## 3. Ghép module và bàn giao

`buildHybridRecommendations({userId,products,ratings,cbfScores,ubcfScores,alpha,limit,allowFallback})` ở `src/recommendation/hybrid-pipeline.js` nhận điểm thô từ hai module cho đúng userId. CbfScores/ubcfScores bắt buộc là mảng, dùng [] khi không có điểm hợp lệ; không truyền lỗi module như một mảng rỗng. Giới hạn 1–5, mặc định 5; alpha mặc định cấu hình hiện có (0.5, chưa tối ưu). allowFallback mặc định true.

Thứ tự: kiểm tra đầu vào → loại mọi sản phẩm đã được userId đánh giá, kể cả điểm thấp → Min-Max riêng → Hybrid → ranker hiện có → reason-builder. Không cắt danh sách thành phần trước khi ghép. Hòa điểm dùng quy tắc mã tăng dần của ranker. Có bất kỳ kết quả cá nhân hóa nào thì giữ kết quả đó, kể cả dưới 5; chỉ gọi dự phòng khi không có kết quả. Điểm bằng 0 vẫn là kết quả cá nhân hóa.

Đầu ra `{user_id,method:'hybrid',status,fallback_used,items}`. status=personalized khi có kết quả; fallback khi đã lấy được danh sách dự phòng; insufficient_history khi không thể tạo kết quả từ dữ liệu hiện có. Danh mục rỗng hoặc mọi sản phẩm đã được đánh giá trả personalized với items=[] và candidate_status=no_candidates để giao diện hiện trạng thái rỗng, không mời đánh giá thêm những sản phẩm đã đánh giá hết. `fallback_used` chỉ true nếu thực sự có sản phẩm dự phòng trong đầu ra.

Items là kết quả thuật toán có product_id/điểm/lý do/rank, chưa có đầy đủ thông tin thẻ sản phẩm. Cường nối product_id với danh mục ở service trước khi trả API. Danh tính phải từ phiên, không lấy userId do trình duyệt gửi. Service kiểm tra đầu ra module tương ứng đúng userId, chuyển trạng thái thiếu dữ liệu thành mảng phù hợp; không bắt lỗi UBCF chưa triển khai để giả thành gợi ý thành công. Quyên giữ thứ tự items và dùng ba trạng thái UI đã có.

Hàm ghép chưa gọi UBCF chưa hoàn tất và chưa nối vào service/route. `/api/recommendations` vẫn trả trạng thái chưa triển khai cho tài khoản đã đăng nhập. Không đổi capability thành true chỉ vì đã có module.

## 4. Ranh giới thực nghiệm và kiểm tra

Khi chạy offline, bên gọi chỉ truyền Train để tính hồ sơ, điểm và thống kê dự phòng. Hàm không thể tự phân biệt một dòng Train với Test nếu bên gọi đưa sai dữ liệu. Không tự nhập rating dự đoán thành rating thật. Dùng allowFallback=false khi đo chất lượng cá nhân hóa riêng. Nếu báo cáo một luồng có dự phòng, phải ghi fallback_used và tách rõ đóng góp; nhóm cần thống nhất mâu thuẫn hiện có giữa mục 2.5/2.6 và 5.2 của Word về việc tính sản phẩm dự phòng trong chỉ số.

25 kiểm thử mới dùng dữ liệu tổng hợp, có ví dụ tính tay và ghép CBF/ranker thật; không phải kết quả thực nghiệm trên bộ Train/Validation/Test đã chốt. Không đặt lại split, không chọn alpha tối ưu, không tuyên bố Hybrid tốt hơn CBF/UBCF.

```sh
node --test tests/score-normalizer.test.js tests/hybrid.test.js tests/fallback.test.js tests/hybrid-pipeline.test.js
npm run check
npm test
```
