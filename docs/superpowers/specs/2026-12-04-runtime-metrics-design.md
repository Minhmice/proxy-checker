# Netnut Rotator — phần 1: đo runtime và lập mốc trước tối ưu

## Mục tiêu và giới hạn

Trang `/metrics` trả lời hai câu hỏi: tiến trình Node phục vụ Netnut Rotator đang dùng bao nhiêu CPU/RAM, và lần chạy rotator gần nhất có kết quả gì? CPU/RAM bao gồm Next.js và Hono trong cùng tiến trình; không bao gồm trình duyệt, Git con, máy 9Router hay tổng tài nguyên hệ điều hành. Không thay lịch bảo trì, thuật toán handoff, dashboard hiện tại hoặc dependencies. Các thay đổi tối ưu thuộc phần 2, không thuộc spec này.

## Hợp đồng đọc

`GET /api/metrics` dùng middleware xác thực hiện có trong `src/server/api/app.ts`; không mở rộng `/api/health`. Trả JSON với `Cache-Control: no-store`. Chỉ lấy mẫu khi có request đã xác thực; không ghi DB, đọc file, gọi upstream, spawn Git hoặc tạo timer server. Không trả thông tin tài khoản, URL upstream, thông điệp lỗi thô hoặc bí mật.

- `instanceId`: mã không bí mật, sinh một lần cho mỗi lần khởi động tiến trình. `sampledAtMs`: thời điểm lấy mẫu theo Unix epoch, dùng để hiển thị. `monotonicMs`: thời gian đơn điệu của server, dùng để tính khoảng cách giữa mẫu.
- `cpuUs`: tổng thời gian CPU user + system tích lũy của tiến trình, microsecond. `rssBytes`, `heapUsedBytes`: RSS của tiến trình và phần V8 heap đang dùng; **không cộng hai số**. `uptimeSec`: thời gian chạy của tiến trình.
- `rotator.running`: trạng thái hiện tại. `rotator.observation`: `null` trước quan sát đầu tiên, sau đó gồm `observedAtMs`, `activeCount`, `totalAccounts`, `degraded`. Chỉ dùng quan sát sẵn trong RAM, không gọi getter có thể nạp snapshot từ đĩa. Số không đã quan sát khác với chưa có mẫu.
- `rotator.lastCycle`: `null` hoặc `{ completedAtMs, durationMs, outcome }`; `outcome` là `ok`, `degraded` hoặc `failed`. Cập nhật ở ranh giới thực thi chung cho lượt thủ công và theo lịch khi một chu kỳ thật kết thúc, kể cả khi lỗi. Lỗi thực thi là `failed`; hoàn tất với snapshot suy giảm là `degraded`. Tick rỗng, lời gọi bị bỏ qua hoặc dùng lại kết quả cũ không phải chu kỳ mới. Trong lúc chạy vẫn giữ kết quả lần trước. Chỉ giữ bản tóm tắt gần nhất; restart xóa trạng thái đo, không phục hồi lịch sử.

## Trang và vòng đời mẫu

Thêm link **Metrics** ở `TopBar`, trang nằm trong layout dashboard đã xác thực. Hai nhóm số liệu: **Node process** và **Rotator**. Ghi đơn vị MiB, giây, ms và chú thích “100% CPU = một lõi”. Trạng thái có nhãn chữ, không dựa vào màu. Không thêm biểu đồ, animation liên tục hoặc listener vào các trang khác. Không đổi polling quota vốn có ở layout chung.

Mỗi tab giữ mẫu trước của riêng mình. CPU (%) = `100 × ΔcpuUs / (1000 × ΔmonotonicMs)`; không chia số lõi, không chặn ở 100%. Cùng instance, cách nhau 5.000 ms và tăng 7.500.000 µs CPU phải cho 150%. Mẫu đầu hiển thị RAM ngay, CPU hiện `—`. Instance đổi, delta CPU âm hoặc delta thời gian không dương: dùng mẫu mới làm mốc, không hiển thị một tỷ lệ giả.

Khi trang hiện, đọc ngay; sau mỗi lần đọc hoàn tất, chờ 5 giây mới đọc tiếp. Tối đa một request đang chạy mỗi tab. Khi ẩn hoặc rời trang: hủy timer/request, bỏ mốc CPU và bỏ qua phản hồi cũ đến muộn. Khi hiện lại: lấy mốc mới. Lỗi mạng: giữ dữ liệu cuối, ghi rõ thời điểm và trạng thái cũ; nếu chưa có mẫu thì hiển thị chưa có dữ liệu. Làm mới ở nhịp kế tiếp, không retry dồn. Mất xác thực: dừng poll, xóa dữ liệu hiển thị và dùng luồng đăng nhập hiện có.

## Mốc đo trước phần 2

Chỉ thu baseline sau khi phần 1 được triển khai và trước thay đổi tối ưu đầu tiên. Chạy bản production với dữ liệu thử cô lập, upstream giả lập và hai phiên đăng nhập đồng thời. Ghi commit, phiên bản Node/browser, máy, kích thước fixture, lịch phát request và công cụ đo để lần đo sau lặp lại được. Không dùng tài khoản thật hoặc chạy backup lên remote thật.

Ba kịch bản: (1) hai dashboard mở nhưng không có request mới trong fixture; (2) cùng dashboard nhận luồng request cố định từ fixture; (3) một chu kỳ rotator trên cùng tập tài khoản thử. Sau khi làm nóng, đo 60 giây cho mỗi kịch bản dashboard, đo trọn chu kỳ cho kịch bản rotator; lặp ba lần, lưu từng lần và trung vị. Dùng hai mẫu API ở hai đầu cửa sổ để tính CPU trung bình, ghi RSS đầu/cuối (không gọi là đỉnh). Ghi thời lượng/kết quả chu kỳ. Đo riêng trình duyệt bằng cùng công cụ trace/profiler ở cả hai lần so sánh: số lần danh sách recent requests render, JS truyền khi tải `/` với cache lạnh. Đếm subprocess Git bằng quan sát ngoài tiến trình khi đọc trạng thái backup từ hai phiên; không gắn bộ đếm thường trực. Không suy diễn CPU trình duyệt từ CPU Node. Baseline là kết quả đo kèm điều kiện, không phải cam kết phần trăm cải thiện.

## Tiêu chí nghiệm thu

1. Request không hợp lệ về xác thực không nhận telemetry. Request hợp lệ trả đúng đơn vị, không cache; đọc liên tiếp không làm chạy rotation hoặc phát sinh I/O lưu trữ/upstream.
2. Kiểm thử bằng mẫu cố định: 0%, 150%, mẫu đầu, restart và delta không hợp lệ. Đọc xen kẽ từ hai phiên không làm thay đổi kết quả của nhau.
3. Kiểm tra trên trình duyệt: không có request metrics ở `/`; mở `/metrics` thấy RAM trước CPU; ẩn hoặc rời trang thì không gửi request mới; quay lại không tính trung bình qua thời gian tab ẩn. Mạng lỗi và mất xác thực có hành vi khác nhau như trên.
4. Chu kỳ thật thành công, suy giảm hoặc lỗi đều ghi đúng kết quả; tick rỗng và lượt bị bỏ qua không ghi đè. Không có quan sát thì hiển thị `—`, không phải 0 tài khoản hoặc trạng thái tốt.
5. Báo cáo baseline phân biệt số đo Node, browser và subprocess, kèm đủ dữ liệu để lặp lại. Phần 1 không tuyên bố đã tối ưu hiệu năng.
