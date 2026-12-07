# Netnut Rotator — phần 1: đo runtime và lập mốc trước tối ưu

## Mục tiêu và giới hạn

Tab **System** (`/metrics`) theo dõi chính máy Windows hoặc Linux chạy Netnut Rotator và hiển thị usage/status 9Router từ nguồn hiện có, kể cả khi router chạy trên máy khác. Không thu tài nguyên máy từ xa; không SSH, agent, sửa cấu hình, restart hay chạy lệnh từ UI. Không đổi dashboard, lịch bảo trì hoặc thuật toán handoff.

## Hợp đồng đọc

`GET /api/metrics` dùng xác thực hiện có, trả `Cache-Control: no-store`; giữ nguyên `/api/health`. Lấy mẫu local theo yêu cầu, không ghi DB, gọi upstream, chạy subprocess hay tạo timer nền. Không trả bí mật, URL upstream hoặc thông điệp lỗi thô. Card 9Router đọc API usage/status hiện có độc lập.

- `instanceId`: mã không bí mật, sinh một lần cho mỗi lần khởi động tiến trình. `sampledAtMs`: thời điểm lấy mẫu theo Unix epoch, dùng để hiển thị. `monotonicMs`: thời gian đơn điệu của server, dùng để tính khoảng cách giữa mẫu.
- `cpuUs`: tổng thời gian CPU user + system tích lũy của tiến trình, microsecond. `rssBytes`, `heapUsedBytes`: RSS của tiến trình và phần V8 heap đang dùng; **không cộng hai số**. `uptimeSec`: thời gian chạy của tiến trình.
- `rotator.running`: trạng thái hiện tại. `rotator.observation`: `null` trước quan sát đầu tiên, sau đó gồm `observedAtMs`, `activeCount`, `totalAccounts`, `degraded`. Chỉ dùng quan sát sẵn trong RAM, không gọi getter có thể nạp snapshot từ đĩa. Số không đã quan sát khác với chưa có mẫu.
- `rotator.lastCycle`: `null` hoặc `{ completedAtMs, durationMs, outcome }`; `outcome` là `ok`, `degraded` hoặc `failed`. Cập nhật ở ranh giới thực thi chung cho lượt thủ công và theo lịch khi một chu kỳ thật kết thúc, kể cả khi lỗi. Lỗi thực thi là `failed`; hoàn tất với snapshot suy giảm là `degraded`. Tick rỗng, lời gọi bị bỏ qua hoặc dùng lại kết quả cũ không phải chu kỳ mới. Trong lúc chạy vẫn giữ kết quả lần trước. Chỉ giữ bản tóm tắt gần nhất; restart xóa trạng thái đo, không phục hồi lịch sử.
- `host`: uptime, RAM tổng và khả dụng theo định nghĩa nguồn OS, CPU tổng và idle tích lũy trên các lõi; dung lượng tổng và khả dụng của volume chứa dữ liệu project. Load average và network counters chỉ hiện nếu có nguồn đáng tin trên OS. Không đọc được từng metric thì trả `null`, không đánh rớt payload.
- `requests`: bộ đếm trong RAM cho API ứng dụng đã hoàn tất; loại `/api/metrics`, `/api/health` và traffic trang. Trả số request, số HTTP 5xx và tổng thời gian xử lý để tính request/s, latency trung bình và tỷ lệ 5xx giữa hai mẫu. Không lưu URL, headers, payload hoặc dữ liệu theo người dùng. Cửa sổ chưa có request không hiện latency hay tỷ lệ lỗi giả.

## Trang và vòng đời mẫu

Thêm link **System** trong `TopBar` của layout đã xác thực. Tách **Máy hiện tại**, **Netnut Rotator** và **9Router**; card router ghi rõ node, phạm vi usage và thời điểm lấy mẫu. Ghi đơn vị; phân biệt 100% CPU tiến trình (một lõi) với 100% CPU host (toàn máy). Trạng thái có nhãn chữ. Không thêm animation liên tục hoặc đổi polling quota hiện có.

Mỗi tab giữ mẫu trước của riêng mình. CPU (%) = `100 × ΔcpuUs / (1000 × ΔmonotonicMs)`; không chia số lõi, không chặn ở 100%. Cùng instance, cách nhau 5.000 ms và tăng 7.500.000 µs CPU phải cho 150%. Mẫu đầu hiển thị RAM ngay, CPU hiện `—`. Instance đổi, delta CPU âm hoặc delta thời gian không dương: dùng mẫu mới làm mốc, không hiển thị một tỷ lệ giả.
CPU host tính `100 × (1 − Δidle / Δtotal)`; mẫu đầu, đổi instance, hoặc delta không hợp lệ hiện `—`. Không trộn CPU/RAM host với số liệu router.

Khi trang hiện, đọc ngay; lên lịch lần kế tiếp sau khi request hoàn tất: 5 giây cho local, 30 giây cho 9Router. Tối đa một request đang chạy cho mỗi nguồn. Khi ẩn hoặc rời trang, hủy timer/request, bỏ mốc tính delta và bỏ qua phản hồi đến muộn. Khi hiện lại, lấy mốc mới. Lỗi riêng một nguồn giữ mẫu cuối kèm thời gian và nhãn dữ liệu cũ; nguồn còn lại tiếp tục. Không retry dồn. Mất xác thực của ứng dụng thì dừng cả hai, xóa dữ liệu và dùng luồng đăng nhập hiện có.

## Mốc đo trước phần 2

Chỉ thu baseline sau khi phần 1 được triển khai và trước thay đổi tối ưu đầu tiên. Chạy bản production với dữ liệu thử cô lập, upstream giả lập và hai phiên đăng nhập đồng thời. Ghi commit, phiên bản Node/browser, máy, kích thước fixture, lịch phát request và công cụ đo để lần đo sau lặp lại được. Không dùng tài khoản thật hoặc chạy backup lên remote thật.

Ba kịch bản: (1) hai dashboard mở nhưng không có request mới trong fixture; (2) cùng dashboard nhận luồng request cố định từ fixture; (3) một chu kỳ rotator trên cùng tập tài khoản thử. Sau khi làm nóng, đo 60 giây cho mỗi kịch bản dashboard, đo trọn chu kỳ cho kịch bản rotator; lặp ba lần, lưu từng lần và trung vị. Dùng hai mẫu API ở hai đầu cửa sổ để tính CPU trung bình, ghi RSS đầu/cuối (không gọi là đỉnh). Ghi thời lượng/kết quả chu kỳ. Đo riêng trình duyệt bằng cùng công cụ trace/profiler ở cả hai lần so sánh: số lần danh sách recent requests render, JS truyền khi tải `/` với cache lạnh. Đếm subprocess Git bằng quan sát ngoài tiến trình khi đọc trạng thái backup từ hai phiên; không gắn bộ đếm thường trực. Không suy diễn CPU trình duyệt từ CPU Node. Baseline là kết quả đo kèm điều kiện, không phải cam kết phần trăm cải thiện.

## Tiêu chí nghiệm thu

1. Request không hợp lệ về xác thực không nhận telemetry. Đọc hợp lệ không cache, không gọi upstream qua API local, không chạy rotation hay ghi lưu trữ. Các bộ đếm loại health/metrics và reset khi tiến trình khởi động lại.
2. Kiểm thử bằng mẫu cố định: 0%, 150%, mẫu đầu, restart và delta không hợp lệ. Đọc xen kẽ từ hai phiên không làm thay đổi kết quả của nhau.
3. Kiểm tra trên trình duyệt: không có request metrics ở `/`; mở `/metrics` thấy RAM trước CPU; ẩn hoặc rời trang thì không gửi request mới; quay lại không tính trung bình qua thời gian tab ẩn. Mạng lỗi và mất xác thực có hành vi khác nhau như trên.
4. Chu kỳ thật thành công, suy giảm hoặc lỗi đều ghi đúng kết quả; tick rỗng và lượt bị bỏ qua không ghi đè. Không có quan sát thì hiển thị `—`, không phải 0 tài khoản hoặc trạng thái tốt.
5. Báo cáo baseline phân biệt số đo Node, browser và subprocess, kèm đủ dữ liệu để lặp lại. Phần 1 không tuyên bố đã tối ưu hiệu năng.
6. Kiểm tra Windows và Linux: disk đúng volume, metric thiếu không thành 0, CPU host và tiến trình tính riêng, 9Router offline không chặn cập nhật local. Đo số lượt gọi upstream theo endpoint trong hai phiên; ưu tiên kiểm tra gọi trùng usage `today` giữa `/stats` và `/recent`, chỉ tối ưu khi có baseline.

## Giai đoạn riêng: Search trên Raspberry Pi

Kiểm tra chỉ đọc trên máy đích: Raspberry Pi 5 Model B Rev 1.0, `aarch64`, 8.062 MiB RAM, 6.485 MiB khả dụng tại thời điểm lấy mẫu, không swap; phân vùng root 29 GiB, còn 18 GiB. Đây là snapshot, không phải ngân sách an toàn hay bằng chứng hai dịch vụ chạy ổn.

Sau khi duyệt phạm vi triển khai, thêm `/temp/` vào `.gitignore`, clone upstream vào `temp/searxng` và `temp/firecrawl`, ghi revision khảo sát. Không deploy từ các checkout này. Kiểm tra manifest ARM64 và dung lượng image cho release đã pin trước khi cài lên Pi. [SearXNG Search API](https://docs.searxng.org/dev/search_api.html) làm nguồn tìm kiếm chính; [Firecrawl self-host](https://github.com/firecrawl/firecrawl/blob/main/SELF_HOST.md) chỉ lấy nội dung khi cần, không chạy tự động trên mọi kết quả.

Đo cùng workload theo bốn cấu hình: 9Router + project, thêm SearXNG, thêm Firecrawl riêng, cuối cùng chạy cả hai. Dùng hai phiên đồng thời; kiểm tra trang tĩnh, trang cần JS, timeout upstream, và chạy tải ổn định 60 phút. Ghi release, profile tài nguyên, workload, p50/p95, lỗi, peak RSS, RAM khả dụng, CPU, nhiệt/throttling, dung lượng đĩa, OOM và restart. So sánh latency và lỗi 9Router với baseline trên cùng tải.

Thử SearXNG trước; Firecrawl bắt đầu với một job đồng thời, queue có giới hạn và timeout, không bật tính năng AI hoặc backend tùy chọn khi không cần. Đặt giới hạn CPU/RAM sau baseline, giữ dependency ports private. Chỉ tích hợp sau khi cả hai không gây OOM, restart ngoài dự kiến, throttling kéo dài hoặc suy giảm 9Router vượt ngưỡng đã duyệt trước benchmark; nếu Firecrawl không đạt, chỉ giữ SearXNG trên Pi và báo rõ giới hạn. Firecrawl không khả dụng vẫn trả kết quả tìm kiếm, không retry dồn.
