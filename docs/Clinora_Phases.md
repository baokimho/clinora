# Clinora · Kế hoạch triển khai Phase 0–9

**Learn. Practice. Care.** · Cập nhật Atlas toàn thân · 21/12/2026 · Mốc đối chiếu `main@fb638e2` · Mốc kế hoạch gốc `main@dc04f01`

Dành cho Kim và agent phát triển. 54 đầu việc theo [roadmap](../ROADMAP.md). Mã việc dùng để theo dõi tiến độ, tách riêng mã lesson. Đã xong 00, 01, 10, 13, 14 (chỉ cho phát triển và thử nội bộ). Task 11 sẵn sàng. Task 15 đang thực hiện. Đã hoàn thành kiểm kê 15.1 và baseline nội bộ 15.2A–15.2C. Chưa có kết quả phỏng vấn, duyệt nội dung pilot hay benchmark.

## Cách bắt đầu trong buổi đầu tiên

1. Đọc điều kiện của mã 11 để phỏng vấn hoặc mục 15 để tiếp tục nhánh kỹ thuật khi được giao. Đối chiếu mô tả và tiêu chí với kế hoạch này nếu tracker riêng còn hiển thị phạm vi cũ.
2. Sau mỗi việc, ghi bằng chứng và trạng thái. Nếu dùng tracker, xuất JSON dự phòng để nhập lại khi đổi máy hoặc di chuyển file. Đừng ghi dữ liệu nhận diện học viên, bệnh nhân hoặc khóa API.
3. Chọn một việc đã đủ phụ thuộc. Giao agent đúng một mã bằng mẫu ở cuối. Người thật phụ trách phỏng vấn, quyền sử dụng, duyệt nội dung và quyết định sản phẩm.
4. Khi mục tiêu thử nghiệm không đạt, ghi trạng thái Chờ và lý do. Không đánh dấu hoàn thành để mở việc sau. Nếu một điều kiện cũ mất hiệu lực, mở lại việc đó và rà soát các việc phụ thuộc.

## Phạm vi và thứ tự

| Phase | Trọng tâm | Các mã | Kết quả cần có |
|---|---|---|---|
| 0 | Nền tảng Clinora | 00, 01 | Giữ nguyên các URL, lịch sử tiến độ và beta cũ. Không áp dụng lại patch. |
| 1 | Xác thực nhu cầu và tính khả thi | 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 1G | Thử kỹ thuật 3D toàn thân riêng và thử bài 2D với học viên. Dùng cả hai nhánh để quyết định tích hợp ở 1G. |
| 2 | Anatomy Atlas foundation | 20, 21, 22, 23, 24, 25 | Nền tảng toàn thân, bật các lớp đạt điều kiện và cho cùng kết quả trên 3D, 2D và bàn phím với từng đích học đã duyệt. |
| 3 | Từ vựng, audio và lưu cụm | 30, 31, 32, 33, 34, 35 | Chọn vùng, học từ, nghe và lưu đúng nguồn sau reload. Chưa xây thuật toán ôn tổng quát. |
| 4 | Hoạt động tương tác | 40, 41, 42, 43, 44 | Bốn chế độ hoạt động với nhiều bản ghi. Đo lần đầu riêng với kết quả cuối. |
| 5 | Virtual Hospital | 50, 51, 52, 53 | Một phòng bệnh 2D dùng được và phòng thử thứ hai chạy bằng dữ liệu. |
| 6 | Patient Simulator | 60, 61, 62, 63, 64 | Một ca hư cấu hoàn thành bằng chữ và giọng nói, có đường lui khi AI không chắc. |
| 7 | My Vocabulary và lịch ôn | 70, 71, 72, 73, 74 | Lưu một lần, ôn đúng hạn, khôi phục trên trình duyệt thứ hai cho cùng tài khoản. |
| 8 | Pilot tích hợp và tinh chỉnh MVP | 80, 81, 82, 83, 84 | Ra quyết định phát hành, chỉnh tiếp hoặc thu hẹp. Không tuyên bố hiệu quả lâm sàng. |
| 9 | Mở rộng theo nhu cầu | 90, 91, 92, 93, 94 | Mỗi module qua một vòng đo riêng trước khi mở rộng tiếp. |

**Luồng chính** đi từ 10 đến 12, qua 16–19. Nhánh 13–15 chạy riêng, gặp nhánh học viên tại 1G. Sau 35 có thể chuẩn bị 70–72. Sau 44 có thể làm phòng bệnh và hội thoại độc lập khi được ưu tiên lại. Mã 73 vẫn cần 72, 44, 53 và 64. Việc tạm hoãn Phase 5–6 có thể chặn 73, 74 và Phase 8. Giữ nguyên các phụ thuộc và phạm vi Phase 8 trong khi chờ quyết định sản phẩm. Số thứ tự không phải thời lượng.

**Ưu tiên hiện tại.** Atlas toàn thân là nền tảng, tiếp đến là chọn cấu trúc, từ vựng, audio và ví dụ, hoạt động học, My Vocabulary và lịch ôn. Tạm hoãn phát triển AI Voice, AI Conversation, Virtual Hospital, Patient Simulator và các module ngoài Atlas. Giữ beta hiện có. P1–P3 là nhóm tính năng tương lai thuộc Phase 9.

## Quy ước hạn chế thay đổi dây chuyền

| Câu hỏi | Nguồn đối chiếu trong repo | Khi sửa |
|---|---|---|
| Đang ở đâu, làm gì tiếp? | ROADMAP.md, docs/product.md | Ghi quyết định thay đổi phạm vi trước khi code. |
| Agent được sửa gì và test gì? | [AGENTS.md](../AGENTS.md), [hướng dẫn kiểm thử](testing.md) | Theo quy tắc kiểm thử theo rủi ro hiện hành. |
| Ai sở hữu dữ liệu và luồng? | ARCHITECTURE.md, docs/content-model.md | Tra cả caller và consumer trước khi đổi contract. |
| Điều hướng và hành vi mobile? | design.md, src/app/App.tsx, src/app/LessonRoom.tsx | Bảo toàn URL, focus, Back, reload và tiến độ. |
| Bài học và phê duyệt? | PILOT-REVIEW.md, docs/pain-location.md, spec từng module | Gắn duyệt với đúng revision. Đổi lời, clip, vùng thì kiểm lại phần bị ảnh hưởng. |
| API và hội thoại? | backend/README.md, docs/voice-chat.md, backend/src | Giữ API cùng origin, secret ở server, xác thực chủ tài khoản từ session. |

Repo có thể thay đổi sau ngày xuất. Khi tài liệu và code lệch nhau, ghi rõ hành vi thực tế, hành vi mong muốn, phạm vi ảnh hưởng và tiêu chí mới. Không để tracker tự quyết định thay chủ sản phẩm.

### Các ranh giới cần giữ

- **Một định danh cho một khái niệm.** Region ID độc lập mesh. Object ID độc lập tọa độ. Entry ID độc lập nhãn dịch. Activity tham chiếu revision của prompt, audio, target và scenario. Đổi asset thì sửa mapping. Đổi nghĩa thì xét revision mới.
- **Một trách nhiệm cho một nơi.** App quản lý shell, route và tích hợp tài khoản. LessonRoom chọn hoạt động. Nội dung khai báo mục tiêu và ví dụ. Renderer chỉ phát sự kiện chọn. Server xác thực, bảo vệ dữ kiện riêng và lưu dữ liệu tài khoản.
- **Không lặp triển khai.** Bản thử 17 dùng trạng thái nhỏ, không đưa schema thử vào production. Mã 33–35 tạo chức năng lưu duy nhất. Mã 70–73 thêm review event và lịch. Completion, saved item và review event có ý nghĩa riêng.
- **Phân biệt lời nói và bằng chứng.** Chỉ tải bản ghi theo lựa chọn người học. Cho sửa transcript trước khi gửi ở luồng ghi âm. Thông báo rõ truyền trực tiếp khi gọi. Không lưu âm thanh thô hoặc hội thoại vào lịch sử học. Không xác nhận năng lực lâm sàng.
- **Chống xung đột Git.** Kiểm tra HEAD và working tree trước khi bắt đầu. Một nhánh cho một thay đổi có thể review, ví dụ `feat/atlas-region-selection`. Khi nhiều agent làm cùng lúc, giao một người sở hữu App, catalogue, schema và lockfile. Chốt interface trước, ghép lần lượt, kiểm tra lại consumer sau khi ghép. Không tự reset, force push, xóa volume hoặc sửa migration đã dùng.
- **Khi cần đổi contract.** Ghi quyết định và ví dụ dữ liệu cũ/mới, thêm đường đọc tương thích, chuyển caller, xác minh dữ liệu lịch sử rồi mới cân nhắc bỏ hỗ trợ cũ ở đợt khác. Nếu lỗi, tắt đường mới và quay về giao diện đã kiểm chứng. Không rollback bằng cách xóa dữ liệu.

## Công việc chi tiết

### Phase 0 · Nền tảng Clinora

**Điều kiện vào.** Đã có trong repo. Chỉ đối chiếu khi tiếp nhận nhánh mới.

#### 00 · Kiểm tra mốc gốc

- [x] Git · Cần mốc repo hiện tại.
- **Thực hiện.** Đối chiếu e79d0af, 151bc2d và dc04f01 với log local. Ghi lại nhánh, HEAD và trạng thái working tree.
- **Nghiệm thu.** Tài liệu, thương hiệu, hướng dẫn test theo rủi ro đã có. Không chạy lại rebrand.

#### 01 · Ghi nhận bằng chứng cũ

- [x] QA · Cần 00.
- **Thực hiện.** Tách báo cáo cũ của agent khỏi các phép đo mới. Báo cáo cũ nêu 15/15 backend và 42/42 Playwright với fixture, có một lần timeout trước đó. Repo chưa có log kèm theo để đối chiếu các số này.
- **Nghiệm thu.** Đánh dấu rõ đây là kết quả lịch sử. Test thật trên máy và AI trực tiếp vẫn chưa được chứng minh.

**Chốt Phase 0.** Giữ nguyên các URL, lịch sử tiến độ và beta cũ. Không áp dụng lại patch.

### Phase 1 · Xác thực nhu cầu và tính khả thi

**Điều kiện vào.** Có baseline. Chạy song song phỏng vấn và khảo sát tài sản. Chỉ làm bài mẫu sau quyết định chủ đề.

#### 10 · Lập hồ sơ khảo sát

- [x] Kim · Cần 01.
- **Bằng chứng.** Hồ sơ `Clinora_Task10.md` được ghi trong JSON tiến độ, gồm mã S01–S08, lời mời tự nguyện, xác nhận đồng ý, năm câu hỏi và bảng từ chối. Chưa phỏng vấn.
- **Thực hiện.** Tạo bảng mã S01–S08. Ghi giai đoạn thực tập, mức tiếng tự nhận, khó khăn và cách xử lý. Chuẩn bị lời mời tự nguyện, không thu thông tin bệnh nhân.
- **Nghiệm thu.** Có tám dòng trống, kịch bản hỏi thống nhất và chỗ ghi trường hợp từ chối. Chưa điền kết quả giả.

#### 11 · Phỏng vấn tám sinh viên

- [ ] Kim · Cần 10.
- **Trạng thái.** Sẵn sàng.
- **Thực hiện.** Hỏi lần gần nhất nghe không trọn câu, phần họ hiểu, điều họ muốn nói và cách xoay xở. Hỏi mở trước khi giới thiệu Atlas. Mỗi người chỉ tính một lần cho mỗi chủ đề.
- **Nghiệm thu.** Có tám cuộc hợp lệ, ghi chú ẩn danh và bảng đếm theo người. Tách khó nghe, thiếu từ, phản xạ và viết ghi chú.

#### 12 · Chọn vấn đề đầu tiên

- [ ] Kim · Cần 11.
- **Thực hiện.** So sánh các nhóm. Đề xuất tiếp tục vị trí đau nếu ≥4/8 tự nêu và không có vấn đề trội hơn. Nếu ngang nhau, hỏi bổ sung trước khi chọn.
- **Nghiệm thu.** Ghi số liệu, lựa chọn, lý do và giả thuyết còn lại. Nếu đổi chủ đề, cập nhật spec và các task lệ thuộc trước khi đi tiếp.

#### 13 · Lập danh sách nguồn 3D

- [x] Kim · Cần 01.
- **Bằng chứng.** JSON tiến độ dẫn `Clinora_Task13.md` ngày 21/12/2026, có bốn nguồn, năm gói, URL và mục chưa xác minh. Khảo sát ban đầu tập trung vào chi dưới.
- **Thực hiện.** Đánh giá phiên bản cụ thể theo phạm vi giải phẫu, cấu trúc mesh, tên giải phẫu, định dạng, kích thước tải và chi phí. Giữ model ngoài Git.
- **Nghiệm thu.** Có bảng so sánh kèm URL gốc, ngày xem và các tiêu chí chưa rõ. Không đồng nhất quyền xem với quyền phân phối.

#### 14 · Kiểm tra quyền từng tài sản

- [x] Kim · Cần 13.
- **Bằng chứng.** Kim chọn Z-Anatomy 1.0 cho phát triển và thử cô lập nội bộ, chấp nhận ghi công và ShareAlike khi áp dụng. Xem [phạm vi và chứng cứ giấy phép](atlas-asset-pipeline.md#license-and-release-boundary). Kiểm tra nguồn của từng thành phần khi mở rộng ngoài chi dưới. Quyền phân phối công khai còn chờ xác minh.
- **Thực hiện.** Đọc điều khoản cho thương mại, sửa đổi, tối ưu, phân phối mesh qua web, ghi công và điều kiện chia sẻ. Lưu nguồn, phiên bản, bằng chứng và người xác minh.
- **Nghiệm thu.** Phân loại được dùng, chờ xác minh hoặc loại. Chỉ dùng tài sản được phép ở đúng phạm vi, kể cả khi test. Chưa đủ quyền thì dừng nhánh 3D.

#### 15 · Full-Body 3D Technical Feasibility

- [ ] Dev · Cần 14.
- **Trạng thái.** Đã hoàn thành 15.1, 15.2A–15.2C và 15.3 trong phạm vi prototype kỹ thuật nội bộ. Chủ sản phẩm đã chấp nhận 15.3A–15.3C. [Báo cáo kiểm kê](atlas-inspection.md) ghi bằng chứng và bảy baseline GLB nội bộ. [Prototype Atlas](../prototypes/atlas/README.md) có bảy nhóm cấp cao, chín logical display layers và tám physical GLB resources: sáu tài nguyên hiện có, Heart riêng và một vascular network dùng chung cho Arteries/Veins. Muscular System và Skeletal System vẫn tải mặc định ở 100%; Cardiovascular khởi đầu tắt và không tải geometry cho đến khi được yêu cầu. Hai candidate Heart và vascular network chỉ được duyệt cho preview kỹ thuật nội bộ; GLB Cardiovascular gộp và GLB Visceral Systems gộp vẫn bị loại. Độ phủ Cardiovascular một phần; anatomical identity, clinical validation, benchmark trên thiết bị thật và production readiness vẫn chờ xác minh. Nervous System tạm hoãn, Body Surface nằm ngoài Full Body và dedicated reproductive geometry bị loại. Task 15 vẫn In Progress; 15.4 và 15.5 còn mở.
- **Phạm vi.** Thử nội bộ toàn thân đa lớp trước 1G, giữ nguyên Blender gốc. Năm vùng chi dưới thuộc giả thuyết nội dung ở nhánh học viên. Năm bước dưới đây thuộc cùng Task 15.

| Bước | Thực hiện và bằng chứng cần lưu |
|---|---|
| 15.1 · Full Model Inspection | Đọc bằng Blender Python và tắt tự chạy mã nhúng. Kiểm kê scene, cây collection, object, mesh, đỉnh, polygon, tam giác, vật liệu, texture, modifier, mesh dùng chung, transform phản chiếu, scale âm, curve, phụ thuộc ngoài và quan hệ lớp. Ghi giới hạn số liệu đã đánh giá, rủi ro export, phiên bản và SHA-256 nguồn trước/sau. |
| 15.2 · Full-body Asset Processing | Thử pipeline GLB toàn thân với Body Surface và bộ xương trước. Chuẩn bị tài sản tải độc lập, phụ thuộc chia sẻ và ánh xạ đúng revision. So kết quả nhập lại về hệ tọa độ, tỷ lệ, mốc, ranh giới và khả năng chọn độc lập. Kiểm tra từng lớp trước khi mở rộng. Lưu baseline hình học và kích thước trước tối ưu. Theo [quy trình tài sản](atlas-asset-pipeline.md). |
| 15.3 · Isolated 3D Web Prototype | Dùng React, TypeScript, Vite, Three.js và React Three Fiber trong [prototype riêng](../prototypes/atlas/README.md). Giữ ngoài shell chính, xác thực, DB, hệ bài học và AI. Xem bốn bước nội bộ bên dưới. |
| 15.4 · Performance Instrumentation | Đo riêng lượt vào ban đầu, tải thêm và bật lại lớp theo [giao thức đo](atlas-performance.md). Ghi kích thước tệp, byte thực truyền, cache, mốc render và chọn, thời gian decode và chuẩn bị GPU nếu đo được, FPS, frame time, tam giác, draw calls, độ trễ chọn, bộ nhớ và giải phóng tài nguyên. Ghi phương pháp và giới hạn đo. |
| 15.5 · Benchmark and Evaluation | Đo tải lạnh và ấm với cơ riêng, xương riêng, cơ cùng xương và cấu trúc hỗ trợ có lý do. Thử thêm lớp đủ điều kiện, opacity, chọn xuyên, zoom gần, bật/tắt, lỗi/thử lại và năm vòng đóng/mở. Đo MSI GF63 Thin 11UC, tablet, điện thoại phổ biến và điện thoại yếu hơn. Giữ ít nhất ba lượt mỗi cấu hình trên từng máy. |

- **15.3A · Viewer foundation and musculoskeletal default preview.** Kiểm tra GLB, xem cơ và xương toàn thân ở 100%, điều khiển camera và từng lớp, bố cục thích ứng, tải/lỗi/thử lại và thu hồi tài nguyên.
- [x] **15.3B · Extended layer loading, visibility and lifecycle — accepted internally.** Chủ sản phẩm chấp nhận prototype kỹ thuật nội bộ với bảy nhóm cấp cao, chín logical display layers và tám physical GLB resources; Cardiovascular giữ Heart độc lập và dùng chung vascular resource cho Arteries/Veins. Giới hạn lâm sàng, độ phủ và sử dụng nội bộ nêu ở trạng thái Task 15 phía trên vẫn áp dụng.
- [x] **15.3C · Selection, highlighting and picking — accepted internally.** Chủ sản phẩm chấp nhận picking theo placement kỹ thuật và highlight qua prototype group mapping. Round 4 xác minh autofocus, refocus, khôi phục camera và giữ selection khi tương tác. Front, Back, Left và Right ưu tiên selection hợp lệ đang hiển thị, rồi layer hoặc nhóm đang isolate, rồi toàn thân. Mapping pin theo asset revision và mapping revision, với fallback về placement kỹ thuật khi nhóm không hợp lệ. Ghi nhận vòng đời geometry dùng chung và thu hồi material clone.
- **15.3D · Integration and feasibility verification — verified in the internal prototype.** Bằng chứng căn chỉnh từ kiểm định GLB và các tổ hợp layer trong viewer. Playwright Round 4 đạt 72/72, gồm bật/tắt nhanh, hai kiểu reset, responsive desktop và touch mô phỏng, điều khiển bàn phím và phản hồi selection, phục hồi lỗi, và vòng đời tài nguyên. Xem [bằng chứng prototype](../prototypes/atlas/README.md#check). Benchmark trên thiết bị thật thuộc 15.4–15.5.

- **Nghiệm thu.** Có báo cáo theo từng máy và tổ hợp lớp, ngưỡng ghi trước, log từng lượt và N/A có lý do. Đề xuất lớp đủ điều kiện, cần giảm tải hoặc cần 2D. Dùng [giao thức đo](atlas-performance.md). Bằng chứng kỹ thuật không thay thế khảo sát nhu cầu, kết quả học hoặc đánh giá thương mại.

#### 16 · Chốt dữ liệu mẫu

- [ ] Nội dung · Cần 12.
- **Thực hiện.** Nếu Task 12 chọn vị trí đau, dùng [bản nháp](pain-location.md) gồm 5 vùng, 3 câu nghe và 1 lượt xác nhận. Tách câu dành riêng sau 24 giờ. Kiểm tra UTF-8 và các ký tự ä, ö.
- **Nghiệm thu.** Bảng ghép vùng, cụm, clip và câu đích có revision. Với bài vị trí đau, không trùng vùng ngay dưới gối với đầu gối. Nếu đổi chủ đề, cập nhật nội dung và tiêu chí liên quan theo 12.

#### 17 · Làm thử luồng 2D

- [ ] Dev · Cần 16.
- **Thực hiện.** Dùng sơ đồ tự vẽ, danh sách bàn phím và dữ liệu 16. Chọn vùng, nghe, thử sai, hỏi lại bằng chữ hoặc phản hồi theo kịch bản, lưu cụm và mở lại sau reload. Dùng đồng hồ giả cho test.
- **Nghiệm thu.** Chạy được toàn luồng không cần AI trả phí, 3D hay migration production. Đáp sai và trả lời mơ hồ không tự hoàn thành.

#### 18 · Duyệt trước khi cho học viên thử

- [ ] Duyệt · Cần 17.
- **Thực hiện.** Giáo viên duyệt câu, âm thanh và biến thể. Điều dưỡng duyệt ranh giới và hội thoại. Kiểm tra quyền sơ đồ, clip, fallback, lưu trùng và thiết bị.
- **Nghiệm thu.** Ghi người duyệt, ngày, revision, điểm cần sửa và kết quả duyệt lại. Chưa duyệt thì chỉ thử nội bộ.

#### 19 · Thử nhỏ 2D

- [ ] Kim · Cần 18.
- **Thực hiện.** Quan sát năm lượt trên điện thoại, không gợi đáp án. Hẹn lại sau 24 giờ với prompt khác. So với ngưỡng 4/5 tự hoàn thành và 3/5 chọn đúng lần đầu khi ôn.
- **Nghiệm thu.** Lưu mẫu số, số vắng, lỗi UX và quyết định tiếp tục, sửa rồi thử lại hoặc dừng.

#### 1G · Quyết định tích hợp 3D

- [ ] Kim · Cần 15, 19.
- **Thực hiện.** Ghép 12, 14, 15 và 19. Xét quyền theo thành phần, lớp đủ điều kiện, thiết bị và đích học đã duyệt. Nếu cấu hình phục vụ bài học chưa đạt hoặc chưa đủ quyền, tiếp tục cải thiện 2D và giữ 1G chờ. Nếu nhu cầu đổi, đánh giá lại nội dung và roadmap.
- **Nghiệm thu.** Ghi quyết định cho phép tích hợp nền tảng toàn thân cùng phạm vi lớp, thiết bị, đích học, bằng chứng và cách quay về 2D trước khi mở 20.

**Chốt Phase 1.** Task 15 được thử cô lập trong phạm vi nội bộ. Tích hợp sản phẩm cần quyết định 1G dựa trên nhu cầu, quyền dùng và hiệu năng. Nếu chưa đủ, giữ bản thử 2D và ghi lý do.

### Phase 2 · Anatomy Atlas foundation

**Điều kiện vào.** 1G cho phép tích hợp nền tảng Atlas toàn thân với các lớp, thiết bị và đích học đã duyệt. Đọc [Atlas](anatomy-atlas.md) và [mô hình nội dung](content-model.md).

#### 20 · Khóa quy ước định danh

- [ ] Dev · Cần 1G.
- **Thực hiện.** Dùng ID giải phẫu ổn định cho cấu trúc và vùng. Quy định phân cấp, bên cơ thể và ánh xạ theo revision. Hỗ trợ một cấu trúc gồm nhiều mesh và chọn độc lập khi dùng chung hình học. Kiểm tra ID thiếu, trùng và node không có đích.
- **Nghiệm thu.** Đổi tên node hoặc thay asset và cập nhật mapping vẫn giữ ID học. Có fixture hợp lệ và fixture cố ý sai.

#### 21 · Tách điểm vào Atlas

- [ ] Dev · Cần 20.
- **Thực hiện.** Kiểm tra App.tsx, LessonRoom.tsx, catalogue và design.md. Chọn vị trí vào Atlas, hành vi Back, URL trực tiếp, focus khi thoát. Chỉ thêm mục có màn hình hoạt động.
- **Nghiệm thu.** Shell cũ mở bình thường. Mã 3D và model chưa tải khi ở trang khác. Test shell, auth và recovery khi chạm điều hướng.

#### 22 · Render một cảnh

- [ ] Dev · Cần 21.
- **Thực hiện.** Sau 1G, chọn renderer và cấu hình mặc định dựa trên Task 15. Ứng viên là hệ cơ và hệ xương ở 100%. Nạp lớp được duyệt khác theo yêu cầu. Cung cấp trạng thái tải, lỗi, thử lại và đường chuyển 2D.
- **Nghiệm thu.** Chỉ tải cấu hình mặc định được duyệt và phụ thuộc cần thiết. Body Surface và hình học sinh sản chuyên biệt nằm ngoài luồng Full Body mặc định. Các lớp khớp hệ tọa độ trên desktop, tablet và điện thoại thật. Tải hỏng, thiết bị thiếu WebGL hoặc mất context có lối ra.

#### 23 · Điều khiển và chọn vùng

- [ ] Dev · Cần 22.
- **Thực hiện.** Thêm xoay, zoom, pan, reset camera, phân biệt kéo và chạm, chọn lại và bỏ chọn. Chỉ bật lớp đã có dữ liệu duyệt. Tránh bắt chọn lớp bị ẩn.
- **Nghiệm thu.** Chọn chính xác từng đích học khi chọn xuyên qua lớp đủ điều kiện hoặc khi cô lập. Chạm sát biên, kéo rồi thả, đổi lớp và resize không chọn nhầm hoặc giữ vùng vô hiệu. Reset camera giữ thiết lập lớp và lựa chọn. Reset viewer khôi phục lớp mặc định.

#### 24 · Đồng bộ ba đường truy cập

- [ ] Dev · Cần 23.
- **Thực hiện.** Dùng cùng regionId cho mô hình, sơ đồ và danh sách. Hiện tiêu điểm, hỗ trợ Enter, Space, đóng panel và trả focus. Ẩn gợi ý đáp án khi luyện nghe.
- **Nghiệm thu.** Chọn cùng vùng trên ba đường cho cùng kết quả. Chế độ ẩn nhãn vẫn dùng được với bàn phím và công nghệ hỗ trợ.

#### 25 · Chốt vòng đời và hiệu năng

- [ ] QA · Cần 24.
- **Thực hiện.** Hủy tải muộn khi thoát. Giải phóng tài nguyên do cảnh sở hữu, listener và vòng render. So sánh 5 lần vào/ra với log 15. Kiểm tra 360 px, 430 px và desktop.
- **Nghiệm thu.** Có báo cáo trước/sau về tải thêm, bật lại và dọn tài nguyên. Xác nhận không có yêu cầu trùng đồng thời, kết quả tải cũ hiện sai, tài nguyên dùng chung bị giải phóng sớm, scene chạy nền hay tăng bộ nhớ liên tục đã biết. Nếu vượt ngưỡng, tối ưu asset hoặc quay về 2D.

**Chốt Phase 2.** Nền tảng hỗ trợ toàn thân. Các lớp được bật theo quyết định 1G. Mỗi đích học đã duyệt có kết quả tương đương trên 3D, 2D và bàn phím.

### Phase 3 · Từ vựng, audio và lưu cụm

**Điều kiện vào.** Atlas ổn định và có duyệt ngôn ngữ. Đây là nơi tạo chức năng lưu dùng chung.

#### 30 · Chuẩn hóa từ và câu

- [ ] Nội dung · Cần 25.
- **Thực hiện.** Khai báo entryId, revision, language tag, lemma hoặc cụm, dạng biến đổi, giải nghĩa tiếng Anh, ví dụ, clip và nguồn. Liên kết thuật ngữ Latin đã duyệt khi có. Liên kết nhiều từ với một cấu trúc qua ID.
- **Nghiệm thu.** polvi, polvessa và polven alapuolella có ngữ cảnh riêng. Không lấy nhãn làm khóa. Fixture lỗi tham chiếu bị phát hiện.

#### 31 · Dựng thẻ từ

- [ ] Dev · Cần 30.
- **Thực hiện.** Hiện từ, biến thể, ví dụ và nút nghe/lưu. Dùng lang="fi" cho tiếng Phần Lan. Desktop dùng panel, mobile có thể đóng mà không mất vùng.
- **Nghiệm thu.** Đổi vùng nhanh không hiện dữ liệu cũ. Từ dài không tràn. Bàn phím quay lại được điểm chọn.

#### 32 · Ghép audio mẫu

- [ ] Dev · Cần 31.
- **Thực hiện.** Kiểm tra useLessonAudio và PlaybackControls trước khi tạo code mới. Một clip hoạt động, phát do thao tác, pause, replay, transcript và retry. Đổi lời đọc thì đổi revision clip.
- **Nghiệm thu.** Clip hỏng vẫn học được bằng chữ. Chuyển vùng hoặc rời màn hình dừng audio. Clip tạm gắn Demo voice.

#### 33 · Chốt hợp đồng lưu

- [ ] Dev · Cần 30.
- **Thực hiện.** Phân biệt mục đã lưu, nguồn xuất hiện và hoàn thành bài. Xác định uniqueness theo chủ sở hữu và mục, cách giữ nhiều nguồn và xử lý revision cũ. Viết ví dụ request, response, lỗi và retry.
- **Nghiệm thu.** Frontend và backend thống nhất về lưu lặp, quyền truy cập, bản cũ, lỗi mạng. Giữ nguyên lịch sử completion.

#### 34 · Lưu theo tài khoản

- [ ] Dev · Cần 33.
- **Thực hiện.** Kiểm tra schema hiện có. Thêm migration mới nếu cần, ràng buộc chống trùng và API cùng origin. Server xác định owner từ session. Kiểm thử trên DB riêng với dữ liệu có sẵn.
- **Nghiệm thu.** Hai request đồng thời không tạo bản sao. Tài khoản B không đọc hoặc sửa được A. Không sửa migration cũ hay xóa volume.

#### 35 · Nối UI và khôi phục

- [ ] QA · Cần 32, 34.
- **Thực hiện.** Lưu khách tại trình duyệt tách biệt. Lưu tài khoản qua API. Hiện pending, thành công, lỗi và retry. Bỏ phản hồi cũ khi đổi tài khoản. Không tự nhập dữ liệu khách vào tài khoản.
- **Nghiệm thu.** Reload giữ nguồn, lưu lại không trùng, lỗi ghi giữ kết quả. Đăng xuất và đổi tài khoản không làm lộ dữ liệu.

**Chốt Phase 3.** Chọn vùng, học từ, nghe và lưu đúng nguồn sau reload. Chưa xây thuật toán ôn tổng quát.

### Phase 4 · Hoạt động tương tác

**Điều kiện vào.** Có regionId, audio và lưu nguồn ổn định. Dùng lại cấu trúc lesson hiện có.

#### 40 · Định nghĩa lượt làm

- [ ] Dev · Cần 35.
- **Thực hiện.** Chốt attempt, prompt revision, lựa chọn đầu, replay, gợi ý, retry và kết quả. Tách hỗ trợ tiếp cận khỏi gợi ý lộ đáp án. Chỉ thêm contract mới khi hoạt động cũ không diễn đạt được.
- **Nghiệm thu.** Bảng chuyển trạng thái có ví dụ đúng, sai rồi đúng, bỏ dở, reset, sự kiện trả về muộn.

#### 41 · Explore và Find It

- [ ] Dev · Cần 40.
- **Thực hiện.** Explore cho phép khám phá tự do. Find It đưa yêu cầu với nhãn ẩn. Kiểm tra chọn đúng, sai, gợi ý và thử lại với ít nhất hai nội dung.
- **Nghiệm thu.** Khám phá không tự ghi hoàn thành. Trả lời sai không ghi đè lần đầu. Thay nội dung không sửa renderer.

#### 42 · Name It

- [ ] Dev · Cần 41.
- **Thực hiện.** Làm nổi vùng, cho nhập từ hoặc tự đối chiếu bản ghi. Nội dung định nghĩa đáp án và biến thể hợp lệ. Giữ dấu tiếng Phần Lan. Chưa có căn cứ thì không chấm phát âm.
- **Nghiệm thu.** Có test đáp án hợp lệ, gần đúng, sai và thiếu mic. Tự nghe lại không biến thành điểm đánh giá khách quan.

#### 43 · Listen & Identify

- [ ] Dev · Cần 42.
- **Thực hiện.** Nghe khi nhãn ẩn, chọn vùng, giữ lựa chọn đầu rồi đối chiếu với vùng đích. Tách nghe lại với xem gợi ý. Không cho âm thanh cũ phát sau đổi câu.
- **Nghiệm thu.** Sai đầu gối và dưới gối có giải thích. Caption, mic bị từ chối và mất audio có đường tiếp tục thích hợp.

#### 44 · Ghép bài hoàn chỉnh

- [ ] QA · Cần 43.
- **Thực hiện.** Ghép hoạt động qua LessonRoom. Kiểm tra URL, Back, focus, reload, lưu thất bại và bài demo cũ. Tách hoàn thành nhận biết khỏi xác nhận hội thoại.
- **Nghiệm thu.** Đúng vùng chưa đủ hoàn thành bài giao tiếp. Kịch bản tạm được đánh dấu rõ. Các bài cũ vẫn giữ ID. Luồng Atlas cốt lõi chạy khi thiếu khóa AI và không gọi API AI trả phí.

**Chốt Phase 4.** Bốn chế độ hoạt động với nhiều bản ghi. Đo lần đầu riêng với kết quả cuối.

### Phase 5 · Virtual Hospital

**Trạng thái.** Tạm hoãn phát triển, chờ xét lại ưu tiên.

**Điều kiện vào.** Có hợp đồng chọn mục và nguồn từ vựng. Đọc docs/virtual-hospital.md.

#### 50 · Lập nội dung phòng

- [ ] Nội dung · Cần 44.
- **Thực hiện.** Bắt đầu với bộ đồ vật nhỏ đã duyệt, gồm xe lăn. Ghi roomId, objectId, vị trí theo revision, tên, hành động và nguồn ảnh.
- **Nghiệm thu.** Mỗi vật có đích chọn, mô tả truy cập và entry từ vựng. Có bằng chứng quyền hình ảnh.

#### 51 · Dựng phòng 2D

- [ ] Dev · Cần 50.
- **Thực hiện.** Ánh xạ vùng bấm theo tỉ lệ ảnh. Đồng bộ danh sách và highlight. Thử xoay màn hình, thay kích thước, zoom và điều hướng phím.
- **Nghiệm thu.** Chọn đúng vật trên màn hình nhỏ. Ảnh lỗi vẫn thao tác được qua danh sách.

#### 52 · Luyện nghe yêu cầu

- [ ] Dev · Cần 51.
- **Thực hiện.** Dùng lại Listen & Identify. Với câu Voisitko tuoda pyörätuolin? chọn xe lăn. So sánh hai đồ vật khi sai và lưu cụm về cùng hệ thống.
- **Nghiệm thu.** Không viết nhánh riêng cho xe lăn. Giữ lần đầu, replay, retry và link về phòng.

#### 53 · Thử phòng thứ hai

- [ ] QA · Cần 52.
- **Thực hiện.** Thêm dữ liệu phòng khác có một vật dùng lại ở vị trí mới. Kiểm tra khi vật cũ bị gỡ ở bản mới. Chỉ mở rộng 30–50 vật sau đánh giá.
- **Nghiệm thu.** Cùng objectId ở vị trí khác không làm mất lịch sử. Không nhân đôi bộ điều khiển hay logic lưu.

**Chốt Phase 5.** Một phòng bệnh 2D dùng được và phòng thử thứ hai chạy bằng dữ liệu.

### Phase 6 · Patient Simulator

**Trạng thái.** Tạm hoãn phát triển, chờ xét lại ưu tiên.

**Điều kiện vào.** Cần Phase 3–4, kịch bản duyệt và fixture giọng nói. Không cần đợi phòng bệnh nếu kịch bản độc lập.

#### 60 · Đặc tả bệnh nhân đầu tiên

- [ ] Duyệt · Cần 44.
- **Thực hiện.** Ghi facts, mục tiêu, biến thể, mức tiếng, revision và điều kiện xác nhận. Tách dữ kiện backend với mô tả công khai. Rà soát tiếng Phần Lan và chuyên môn.
- **Nghiệm thu.** Bộ ví dụ gồm hỏi đúng, đồng nghĩa, chỉ chào, chỉ sai vị trí và không rõ. Có duyệt trước khi cho người học dùng.

#### 61 · Xây fixture và tiêu chí

- [ ] Dev · Cần 60.
- **Thực hiện.** Đọc conversation-contract.ts, conversation.ts, voice.ts và docs/voice-chat.md. Tách lời đáp khỏi kết luận mục tiêu. Mô phỏng timeout, 429, 5xx, dữ liệu không hợp lệ và trả lời trễ.
- **Nghiệm thu.** Kiểm thử chạy offline, không ghi tiền thật hoặc đưa secret ra client. Không coi câu do model sinh là bằng chứng duy nhất.

#### 62 · Hoàn chỉnh đường nhập chữ

- [ ] Dev · Cần 61.
- **Thực hiện.** Nối đúng vùng với câu hỏi xác nhận. Trả về ý đã hiểu, ý thiếu và phản hồi bệnh nhân. Giữ bản nháp, tránh gửi hai lần, không áp dụng kết quả phiên trước.
- **Nghiệm thu.** Câu tương đương hợp lệ được chấp nhận. Chỉ chào không hoàn thành. Sai vùng cần làm rõ. Retry không nhân đôi kết quả.

#### 63 · Thêm giọng nói

- [ ] Dev · Cần 62.
- **Thực hiện.** Chọn đường ghi rồi sửa transcript cho bài có đánh giá. Nếu dùng WebRTC cho đối thoại, nêu rõ thời điểm truyền âm thanh và không mặc định chấm từ phiên tự do. Dùng lại cleanup hiện có.
- **Nghiệm thu.** Từ chối mic, cấp muộn, mute, end, mất mạng và rời route đều xử lý được. Không lưu raw audio hoặc chat trong hồ sơ học.

#### 64 · Ghép Atlas với hội thoại

- [ ] QA · Cần 63.
- **Thực hiện.** Kiểm tra một lần độc lập và một lần có gợi ý. Quay lại vùng sai để sửa. Đảm bảo kết quả và nút lưu vẫn hiển thị khi backend lỗi.
- **Nghiệm thu.** Chỉ hoàn thành khi đúng vùng và xác nhận được ý. Talk with AI cũ vẫn độc lập. Chỉ mở rộng tới 10 ca khi có dữ liệu thử nghiệm.

**Chốt Phase 6.** Một ca hư cấu hoàn thành bằng chữ và giọng nói, có đường lui khi AI không chắc.

### Phase 7 · My Vocabulary và lịch ôn

**Điều kiện vào.** Có chức năng lưu từ Phase 3. Có thể chuẩn bị lịch sau 35, kiểm tra tích hợp sau 4–6.

#### 70 · Chốt quy tắc ôn

- [ ] Dev · Cần 35.
- **Thực hiện.** Tách saved item, review event, lịch đến hạn và lesson completion. Định nghĩa khóa chống gửi lặp, thời điểm lưu lần đầu và xử lý mục bị cập nhật hoặc gỡ.
- **Nghiệm thu.** Có ví dụ cùng cụm từ nhiều nguồn, revision cũ, lần lưu trùng và hai submit cùng lúc. Không thay completion lịch sử.

#### 71 · Triển khai mốc 24 giờ

- [ ] Dev · Cần 70.
- **Thực hiện.** Tính thời điểm tuyệt đối t0 + 24h cho bài mẫu. Dùng clock điều khiển trong test. Định nghĩa rõ giới hạn khi offline và thiết bị sai giờ.
- **Nghiệm thu.** Chưa đến hạn tại 23:59:59, đến hạn tại 24:00:00, đổi múi giờ không thay kết quả. Retry không đẩy hạn lùi.

#### 72 · Danh sách và phiên ôn

- [ ] Dev · Cần 71.
- **Thực hiện.** Tạo bộ sưu tập, lọc mục đến hạn, quay về nguồn. Dùng prompt khác lần học. Phân biệt nghe, nhận biết, nhớ chủ động và tự so giọng.
- **Nghiệm thu.** Thiếu audio có text fallback. Xem đáp án được ghi hỗ trợ. Không biến tự đánh giá thành kết luận phát âm.

#### 73 · Kiểm tra đồng bộ

- [ ] QA · Cần 72, 44, 53, 64.
- **Thực hiện.** Thử lưu từ Atlas, hoạt động, phòng bệnh và hội thoại. Đăng nhập cùng tài khoản ở browser khác. Thử đổi user khi request đang chờ và gửi lại sau timeout.
- **Nghiệm thu.** Không mất nguồn, không rò tài khoản, không cộng hai lần. Mục khách vẫn ở máy cũ. Ghi lại chính sách khi nội dung hết hiệu lực.

#### 74 · Đánh giá thuật toán

- [ ] Kim · Cần 73.
- **Thực hiện.** Đọc dữ liệu sự kiện thực có. Chỉ đánh giá FSRS khi có đủ bằng chứng và mục tiêu so sánh. Quyết định cách giữ lịch nếu thay thuật toán.
- **Nghiệm thu.** Có lý do giữ lịch đơn giản hoặc đề xuất thử riêng. Không buộc cài FSRS để kết thúc Phase 7.

**Chốt Phase 7.** Lưu một lần, ôn đúng hạn, khôi phục trên trình duyệt thứ hai cho cùng tài khoản.

### Phase 8 · Pilot tích hợp và tinh chỉnh MVP

**Điều kiện vào.** Các luồng 2–7 đã ghép. Dùng bản được duyệt, thiết bị thật và dữ liệu giả lập.

#### 80 · Khóa bản pilot

- [ ] QA · Cần 74.
- **Thực hiện.** Ghi commit, asset, clip, scenario revision, người duyệt, quyền dùng, môi trường và kế hoạch quay lui. Chuẩn bị dữ liệu thử, tách khỏi production.
- **Nghiệm thu.** Không còn lỗi chặn đăng nhập, mất dữ liệu, mic chạy ngầm, quyền chưa rõ hoặc nội dung chưa duyệt. Có người phụ trách xử lý sự cố.

#### 81 · Chạy kiểm thử phát hành

- [ ] QA · Cần 80.
- **Thực hiện.** Theo docs/testing.md chạy type-check, build hai phần, backend integration, Playwright với fixture cùng origin, kiểm tra link và diff. Kiểm tra riêng thiết bị thật và đường fallback.
- **Nghiệm thu.** Báo số pass, fail, skip và trường hợp chưa kiểm chứng. Phân biệt fixture với live. Không tăng timeout chỉ để lấy kết quả xanh.

#### 82 · Quan sát 5 học viên

- [ ] Kim · Cần 81.
- **Thực hiện.** Áp dụng kịch bản thống nhất. Ghi lần đầu, gợi ý, thời gian, xác nhận và lỗi. Sau 24h kiểm tra câu mới. Nếu trùng người Phase 1 ghi rõ phơi nhiễm trước.
- **Nghiệm thu.** Báo x/5, số vắng và lần có hỗ trợ. Mục tiêu đề xuất 4/5 tự làm và 3/5 đúng lần đầu hôm sau. Không gộp hai đợt thử.

#### 83 · Đánh giá tuần đầu

- [ ] Kim · Cần 82.
- **Thực hiện.** Đề nghị chọn bài tiếp theo. Tách quay lại thật, ý định mua và thanh toán. Ghi tổng chi phí AI kể cả retry, số bài hoàn thành và lỗi trên từng thiết bị.
- **Nghiệm thu.** Chi phí mỗi bài = chi phí cùng kỳ / số hoàn thành hợp lệ. Khi mẫu số 0 ghi chưa tính được. Fixture không chứng minh giá live.

#### 84 · Quyết định phát hành

- [ ] Kim · Cần 83.
- **Thực hiện.** Phân nhóm lỗi và nhu cầu. Ưu tiên riêng tư, mất dữ liệu và sai nội dung trước thẩm mỹ. Chạy lại ca lỗi, mở rộng regression theo ảnh hưởng. Xác nhận lại phạm vi sau sửa.
- **Nghiệm thu.** Ghi quyết định, bằng chứng, người chịu trách nhiệm và ngày xem lại. Chỉ mở Phase 9 khi có nhu cầu cụ thể. Không tự deploy.

**Chốt Phase 8.** Ra quyết định phát hành, chỉnh tiếp hoặc thu hẹp. Không tuyên bố hiệu quả lâm sàng.

### Phase 9 · Mở rộng theo nhu cầu

**Điều kiện vào.** Hoàn tất đánh giá MVP. Chỉ chọn phần đã có bằng chứng. Các mục dưới là định hướng, chưa cam kết ngày phát hành.

#### 90 · P1 Medical Dictionary

- [ ] Dev · Cần 84.
- **Thực hiện.** Thiết kế tra lemma, dạng biến đổi, từ ghép và trường hợp nhiều nghĩa. Thử polvessa → polvi → Atlas. Dùng chung bản ghi từ và âm thanh.
- **Nghiệm thu.** Từ không có kết quả, nhiều nghĩa hoặc liên kết gỡ đều có phản hồi. Không tạo kho từ riêng.

#### 91 · P1 Clinical Procedures

- [ ] Duyệt · Cần 84.
- **Thực hiện.** Chọn một quy trình có nhu cầu. Luyện chào, giải thích, đưa yêu cầu và kết thúc. Mời giáo viên và điều dưỡng duyệt trước khi nhân lên năm bài.
- **Nghiệm thu.** Đánh giá ý giao tiếp, không chấm năng lực điều trị. Các bước và câu là dữ liệu có revision.

#### 92 · P2 Medical Documentation

- [ ] Dev · Cần 90, 91.
- **Thực hiện.** Thử một lời kể hư cấu và bộ dữ kiện chuẩn. So sánh ghi chú của người học với ý đã có, thiếu hoặc tự thêm. Cho xem giải thích và làm lại.
- **Nghiệm thu.** Ba ca chuẩn kiểm tra đủ ý, bỏ sót, thêm thông tin sai. Không nhập hồ sơ bệnh nhân thật. Duyệt cách diễn đạt chuyên ngành.

#### 93 · P3 Shift Simulator

- [ ] Dev · Cần 92.
- **Thực hiện.** Nối bàn giao, tìm vật dụng, hỏi bệnh nhân, ghi chú và báo cáo. Duy trì một tập dữ kiện theo ca và quy tắc khôi phục chặng dở.
- **Nghiệm thu.** Đổi bước và resume không đổi dữ kiện, không nhân đôi kết quả. Tóm tắt chỉ dựa trên hành động đã ghi nhận.

#### 94 · Xét ngành hoặc ngôn ngữ mới

- [ ] Kim · Cần 93.
- **Thực hiện.** Chạy thử một bộ nội dung thứ hai trên cùng contract. Đánh giá nhu cầu, người duyệt, quyền audio, chi phí và tác động lên search, UI, lịch ôn.
- **Nghiệm thu.** Ghi quyết định mở rộng hoặc hoãn. Nếu cần đổi contract, lập kế hoạch tương thích và kiểm tra lịch sử trước khi sửa.

**Chốt Phase 9.** Mỗi module qua một vòng đo riêng trước khi mở rộng tiếp.

## Mẫu thu thập bằng chứng

### Phỏng vấn trước khi giới thiệu giải pháp

> Mình đang tìm hiểu việc dùng tiếng Phần Lan trong kỳ thực tập. Bạn có thể bỏ qua câu hỏi bất kỳ. Đừng kể tên, nơi làm việc cụ thể hoặc chi tiết nhận diện bệnh nhân. Bạn có đồng ý để mình ghi chú ẩn danh không?

1. Lần gần nhất bạn bị khựng khi nghe hoặc nói tiếng Phần Lan là khi nào?
2. Bạn hiểu phần nào, muốn đáp điều gì và cuối cùng xử lý ra sao?
3. Tình huống tương tự xuất hiện bao nhiêu lần trong kỳ vừa rồi?
4. Bạn đã dùng cách gì để luyện? Phần nào vẫn khó?
5. Nếu chỉ được luyện một tình huống trước ca tới, bạn chọn gì? Vì sao?

| Mã | Giai đoạn | Khó khăn tự nêu | Cách xử lý | Chủ đề chính | Lặp lại | Ghi chú ẩn danh |
|---|---|---|---|---|---|---|
| S01 | | | | | | |
| S02 | | | | | | |
| S03 | | | | | | |
| S04 | | | | | | |
| S05 | | | | | | |
| S06 | | | | | | |
| S07 | | | | | | |
| S08 | | | | | | |

### Phiếu quan sát, dùng bản riêng cho mỗi đợt

| Mã | Thiết bị | Lần chọn đầu | Replay / gợi ý | Xác nhận | Tự hoàn thành | 24h lần đầu | Quay lại trong tuần |
|---|---|---|---|---|---|---|---|
| T01 | | | | | | | |
| T02 | | | | | | | |
| T03 | | | | | | | |
| T04 | | | | | | | |
| T05 | | | | | | | |

Định nghĩa đề xuất cần thống nhất trước thử. Tự hoàn thành là chọn đúng và hỏi xác nhận không có người hướng dẫn hoặc gợi ý lộ đáp án. Nghe lại và công cụ hỗ trợ tiếp cận không tự động bị coi là gợi ý. Chọn sai rồi xem đáp án được ghi có hỗ trợ. Ghi vắng riêng, vẫn báo trên mẫu số 5. Dùng mã mới cho mỗi đợt. Không suy rộng từ nhóm nhỏ.

### Phiếu tài sản và hiệu năng

- Asset, phiên bản, URL, tác giả, ngày truy cập, điều khoản, quyền thương mại, sửa đổi, phát qua web, ghi công, phụ thuộc kèm theo, bằng chứng, người kiểm tra, kết luận.
- Dùng [giao thức và phiếu benchmark Atlas](atlas-performance.md) cho cấu hình, ngưỡng trước khi đo, log và kết luận.

### Mẫu quyết định và bàn giao

```text
Ngày / người chịu trách nhiệm / mã việc / HEAD trước và sau
Phạm vi và điều đã thay đổi
Bằng chứng và đường dẫn tới báo cáo hoặc commit
Kiểm tra đã chạy / pass / fail / skip / chưa kiểm
Điểm chưa rõ / ai xử lý / ngày xem lại
Quyết định tiếp tục, sửa và thử lại, hoãn hoặc dừng
Mã phụ thuộc bị ảnh hưởng / tài liệu cần đồng bộ / đường quay lui
Mã tiếp theo đủ điều kiện
```

## Kiểm thử và giao việc cho Codex

Dùng [AGENTS.md](../AGENTS.md) để chọn phạm vi kiểm thử theo rủi ro và [hướng dẫn kiểm thử](testing.md) để tra cách chạy. Kiểm tra tiêu chí nghiệm thu của đúng mã việc. Ghi rõ kết quả nào thuộc lần chạy hiện tại.

### Prompt cho một việc

```text
Đang làm Clinora ở D:\clinora. Chỉ thực hiện mã [ID] dưới đây.
[Dán phần công việc và nghiệm thu, kèm bằng chứng các dependency.]
Đọc AGENTS.md, ROADMAP.md và phần spec liên quan. Kiểm tra Git HEAD,
working tree, caller và test bị tác động. Tôn trọng thay đổi chưa commit.
Nếu tài liệu lệch code, nêu chỗ lệch và tác động trước khi đổi contract.
Không tự tăng phạm vi, triển khai task kế, dùng API trả phí, commit,
push hoặc deploy nếu chưa được yêu cầu. Không bịa dữ liệu người dùng.
Test theo rủi ro, chỉ chạy lại phần bị ảnh hưởng.
Trả lời tiếng Việt gồm kết quả, file, bằng chứng, test thực chạy, rủi ro
chưa xác minh và mã tiếp theo. Nếu thiếu duyệt, giữ trạng thái chờ.
```

### Khi kế hoạch thay đổi

Ghi mã bị ảnh hưởng và giữ bản JSON cũ nếu dùng tracker. Chỉ sửa nhánh phụ thuộc liên quan. Nếu phỏng vấn cho thấy vấn đề khác trội hơn, xem lại 16–19 và 1G trước khi chạm Atlas. Nếu đổi nhà cung cấp model, kiểm tra lại 14–15, 20 và 22–25. Nếu thay schema lưu, kiểm tra 33–35 và 70–73. Quyết định thay đổi phạm vi thuộc về người phụ trách sản phẩm.
