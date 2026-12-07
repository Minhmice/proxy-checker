# Search Ops: vận hành SearXNG và Firecrawl trên Pi

**Phạm vi:** trang `/search-ops` của Netnut Rotator. Thiết kế này không cấp phép chạy benchmark, cài dịch vụ, thay boot flags hay triển khai lên Pi. Điều kiện vận hành lấy từ [hướng dẫn search trên Pi](../../../deploy/search/README.md); phiên bản nguồn tham chiếu nằm trong [hồ sơ upstream](../research/2026-12-07-pi-search-revisions.md).

## 1. Quyết định sản phẩm

`/metrics` tiếp tục đo máy đang chạy Netnut Rotator. `/search-ops` trả lời ba câu hỏi khác: dịch vụ search nào trên Pi đang suy giảm, sự kiện nào giải thích triệu chứng, và thay đổi cấu hình có cải thiện kết quả mà không làm hại 9Router không? Trang hoạt động khi cả hai dịch vụ chưa cài, khi chỉ SearXNG chạy và khi cả hai chạy. Mở trang không khởi động dịch vụ, gửi truy vấn tìm kiếm, tạo job crawl hay chạy benchmark.

Chọn điều khiển có giới hạn thay vì trang chỉ đọc hoặc console Podman. Người vận hành cần thử engine và timeout mà không phải tạo image mới. Ngược lại, đổi image làm thay đổi cả phần mềm lẫn ý nghĩa metrics nên chỉ rollout bằng profile đã benchmark đạt. Không có shell, trình sửa Compose/`.env`, nút reboot, target tùy ý hay quyền điều khiển 9Router/Netnut Rotator. SearXNG phục vụ tìm kiếm; Firecrawl là tác vụ lấy nội dung được yêu cầu riêng, không tự crawl các kết quả search.

## 2. Thành phần và quyền hạn

- **Trình duyệt:** dùng cùng phiên dashboard và điều hướng hiện tại. Đọc tổng quan, metrics, log đã lọc, cấu hình hiệu lực, lịch sử thao tác và báo cáo benchmark. Không gọi cổng quản trị upstream trực tiếp. Control bị khóa phải nêu lý do bằng chữ, không chỉ đổi màu.
- **Backend dashboard:** xác thực mọi yêu cầu Search Ops, lấy dữ liệu từ đúng một Pi đã cấu hình ở phía server, trả dữ liệu chuẩn hóa. Thao tác ghi cần xác thực lại bằng credential operator riêng. Grant phía server gắn với định danh operator và phiên dashboard, hết hạn tuyệt đối sau 10 phút hoặc ngay khi logout/mất phiên; không lưu credential trong trình duyệt. Bắt buộc kiểm tra origin/chống CSRF với yêu cầu thay đổi, giới hạn lần thử xác thực. Không cấu hình credential thì chỉ đọc. Hết grant chặn thao tác mới, không hủy thao tác đã được Pi tiếp nhận.
- **Controller trên Pi:** tài khoản rootless riêng chỉ sở hữu stack search. Nếu dashboard cùng máy, dùng Unix socket phân quyền; nếu dashboard trên PC, dùng kênh riêng xác thực hai đầu tới controller đã ghim danh tính. Không chấp nhận địa chỉ do browser cung cấp. Web app không giữ Podman socket hay quyền shell trên Pi. Controller tự xác thực peer, kiểm schema, profile, giới hạn, trạng thái và khóa thao tác trước khi thực thi; không tin việc UI ẩn nút.
- **Nguồn dữ liệu:** controller đọc metrics và log của đúng các thành phần search, tài nguyên host Pi và kết quả probe 9Router **chỉ đọc**. Credential upstream ở phía dịch vụ; không qua payload preview, log, export hay browser. Không có controller hoặc mất kết nối là trạng thái riêng, không suy ra hai dịch vụ đã dừng.

## 3. Tổng quan và metrics

Mỗi card ghi dịch vụ, host, phiên bản/image digest, trạng thái, thời điểm lấy mẫu thành công gần nhất. Phân biệt **chưa triển khai**, **đã dừng**, **đang chạy**, **suy giảm**, **không liên lạc được**. Độ mới là thuộc tính riêng: phản hồi mới nhưng một engine lỗi là *suy giảm*, không phải *dữ liệu cũ*. Giữ mẫu tốt cuối cùng kèm tuổi mẫu khi lần đọc sau lỗi; chưa có mẫu thì dùng “chưa có dữ liệu”, không thay bằng 0. Không công bố URL nội bộ hoặc secret trong thông báo lỗi.

| Nguồn | Số liệu và cách diễn giải |
| --- | --- |
| SearXNG | Health; số request, p50/p95, timeout, truy vấn rỗng, số kết quả và phản hồi một phần. Lỗi và thời gian theo engine khi upstream cung cấp. Ưu tiên `/healthz`, `/stats/errors` và `/metrics` khi được cấu hình xác thực; không phân tích HTML của `/stats`. Số liệu chỉ quan sát được tại client của project phải ghi rõ “request qua Netnut Rotator”, không đại diện mọi client. |
| Firecrawl | Job chờ/đang chạy, thành công/lỗi/timeout; tách thời gian trong queue khỏi thời gian worker xử lý. Dùng metrics quản trị nội bộ và sự kiện job có sẵn. Tách fixture tĩnh và fixture cần JavaScript trong benchmark. Không suy ra thời gian chờ hay RSS worker từ tổng thời gian hoặc RAM host. |
| Pi | `MemAvailable`, CPU, disk, nhiệt độ, throttling; OOM/restart và CPU/RAM theo container nếu đọc được. Không lấy mẫu PC thay cho Pi. Hiển thị độc lập khả năng **đo RAM** và khả năng **áp trần RAM**. |
| Request phía ứng dụng | Thời gian từ lúc gửi tới lúc nhận kết quả cuối, tỷ lệ lỗi, số mẫu. Phân biệt tải người dùng với probe và tải thử; không đưa probe vào số liệu người dùng. |

Mỗi chuỗi có nguồn, đơn vị, cửa sổ thời gian và số mẫu; trường không được revision đang dùng hỗ trợ ghi “không khả dụng”. Không tính p95 từ trung bình hay lấy trung bình các p95. Trang đọc một snapshot dùng chung mỗi 5 giây khi hiển thị; hai phiên không tạo hai vòng thu mẫu trên Pi. Sau ba chu kỳ không có mẫu mới, hiện dữ liệu cũ. Dừng polling của tab khi ẩn/rời trang. Không cài thêm kho time-series: giữ lịch sử tương tác gần nhất trong bộ đệm giới hạn một giờ; lưu báo cáo benchmark tổng hợp riêng để đối chiếu dài hạn.

## 4. Log và chẩn đoán

Timeline hợp nhất log ứng dụng, log container của API/worker và sự kiện vận hành như restart/OOM. Mỗi dòng có timestamp, nguồn, component, level, thông điệp an toàn; nếu có thì kèm request/job ID, operation ID hoặc benchmark run ID. Không tự ghép sự kiện cùng thời điểm thành cùng request. Từ lần Apply mở được log đúng operation; từ job xem được các mốc queue/worker nếu nguồn phát ID tương ứng.

Lọc theo thời gian, nguồn, level và ID. Mở panel mới lấy 100 dòng gần nhất; mỗi trang tối đa 200 dòng. Chế độ live nối từ cursor, chỉ hoạt động khi panel hiển thị; hỗ trợ pause, tiếp tục, tải đoạn đã lọc. Khi cursor hết hạn do log xoay vòng, đánh dấu khoảng thiếu. Khi client chậm, giới hạn buffer và báo số dòng bỏ qua nếu biết; không chặn worker. Export dùng cùng bộ lọc và quy tắc an toàn, tối đa 1 MiB/lần, báo khi bị cắt.

Chỉ trả trường chẩn đoán cho phép. Loại token, cookie, header xác thực, query người dùng, URL có tham số nhạy cảm và nội dung crawl **trước khi** lưu vào bộ đệm, truyền hoặc export. Với dòng thô không thể tách an toàn, chỉ trả metadata và lý do ẩn. Raw log xoay vòng ở Pi, không sao chép vô hạn vào DB. Kiểm thử cả lỗi upstream nhiều dòng và dữ liệu giống HTML; render log như văn bản. Chẩn đoán chủ động chỉ chạy khi operator yêu cầu: một fixture cố định, một lượt tại một thời điểm, giới hạn timeout của profile; không nhận URL hoặc truy vấn tự do.

## 5. Cấu hình, Apply và phục hồi

**Profile** là manifest có phiên bản, service, digest ARM64 bất biến, tham số và giới hạn cho phép. Profile rollout gắn với báo cáo đạt của đúng digest/config/host class; dấu “đạt” chỉ do bộ nhập báo cáo tin cậy trên Pi ghi, không do UI đặt. Draft chỉ chỉnh engine SearXNG trong allowlist (ít nhất một engine) và timeout; Firecrawl cho chỉnh concurrency, tổng sức chứa queue và timeout theo giới hạn profile. Trường không sửa được ở revision đó bị khóa. Thử tham số mới trong giới hạn không kế thừa nhãn “đã benchmark đạt”. Không tải image/tag tùy ý. Cài đặt ban đầu và cấp credential thực hiện ngoài dashboard.

Với dịch vụ đã được provision, operator có thể áp dụng cấu hình, start/stop/restart, rollback hoặc rollout profile đạt. Preview bắt buộc cho mọi thao tác thay đổi: nêu diff, base revision, digest, ảnh hưởng restart và job đang chạy. Nếu Firecrawl có job đang chạy/chờ hoặc không xác minh được queue, chặn thay đổi làm gián đoạn worker; không tự xóa job. Ngoại lệ duy nhất là dừng khẩn để bảo vệ host: nêu rõ nguy cơ gián đoạn job, ghi lý do và kết quả vào audit. Khi đã dừng theo yêu cầu thì không tự bật lại vì probe thất bại.

1. Backend nhận xác nhận operator cho đúng preview. Controller kiểm lại base revision và trạng thái thực tế dưới một khóa thay đổi cho cả Pi. Revision cũ trả conflict, yêu cầu preview lại. Mỗi lần xác nhận có khóa chống gửi lặp; retry cùng yêu cầu trả cùng operation ID, không restart lần hai.
2. Trước tác động, ghi bền vững operation, actor, trạng thái cũ và diff đã lọc. Nếu không ghi được, từ chối thay đổi. Kiểm tra giới hạn profile, dự địa host và điều kiện của hành động. Không dùng kiểm tra RAM thấp để ngăn **dừng** một dịch vụ đang gây áp lực.
3. Chỉ đổi stack đích. Apply cấu hình nguyên tử; chạy probe sức khỏe và fixture chức năng có timeout sau thao tác đưa dịch vụ lên. Với stop, xác nhận đã dừng thay vì gửi fixture. UI mất kết nối không đồng nghĩa thất bại; nối lại bằng operation ID.
4. Apply/rollout lỗi sau khi đã thay đổi: quay về đúng digest, cấu hình và trạng thái chạy trước đó **một lần**, chỉ khi an toàn. Nếu phục hồi buộc khởi động dịch vụ đang bị khóa an toàn, không khởi động. Không xác minh được kết quả hoặc rollback thất bại: đánh dấu **cần can thiệp**, không lặp lệnh. Controller khởi động lại phải đối chiếu journal với trạng thái thật trước khi nhận thay đổi mới; không phát lại lệnh chưa rõ kết quả.
5. Audit ghi thời điểm, actor, action, target, revision trước/sau, kết quả probe/rollback và liên kết log. Người xem không sửa/xóa audit qua UI. Một lần probe đạt không nâng profile thành “benchmark đạt”.

## 6. Benchmark Lab và điều kiện chấp nhận trên Pi

Lab đọc, so sánh và xuất JSON kết quả các lượt chạy **được duyệt riêng**; mở trang hoặc Apply không kích hoạt tải dài. Mỗi báo cáo lưu run ID, fixture/workload version, host và khả năng cgroup, revision/digest, profile hiệu lực, thay đổi đang thử, thời gian warmup/đo, số phiên, cadence, số mẫu, lỗi, latency, chất lượng kết quả, RAM tối thiểu, nhiệt độ/throttling, OOM/restart và tác động tới 9Router. Không lưu nội dung truy vấn người dùng hay trang đã crawl. Không cho giá trị nhập từ browser trở thành bằng chứng cho phép rollout.

So sánh baseline chỉ có 9Router + Netnut Rotator với SearXNG riêng, Firecrawl riêng, rồi chạy chung sau khi từng dịch vụ đạt. Giữ cùng hai phiên, fixture, cadence và cửa sổ tải 60 phút; tách cold/warm. Chỉ hiển thị delta cùng điều kiện ngoại trừ biến chủ đích đang thử. Nếu khác workload/host hoặc thiếu dữ liệu bắt buộc, vẫn xem từng báo cáo nhưng không kết luận cải thiện hoặc cho rollout. SearXNG xét latency **và** tỷ lệ rỗng/thiếu engine; Firecrawl xét queue wait, tỷ lệ hoàn tất và tài nguyên. Hiện mẫu số, không xếp hạng bằng một con số tổng hợp.

- Dừng tải search nếu probe 9Router hỏng, OOM/restart ngoài dự kiến hoặc `MemAvailable < 1 GiB`. Giữ 9Router nguyên trạng. Lượt dừng sớm có lý do, thời điểm và mẫu cuối; không được tính đạt.
- Yêu cầu steady-state còn ít nhất 2 GiB RAM; tỷ lệ lỗi 9Router không tăng, không throttling kéo dài, và phần tăng p95 9Router không vượt `max(20% × p95 baseline, 25 ms)`. So cùng kịch bản; không lấy idle để so loaded. Dùng tiêu chí workload đã chốt trước cửa sổ thử cho chất lượng search/job.
- Hồ sơ Pi hiện ghi rootless Podman không có controller `memory`, không có swap. Khóa start/restart Firecrawl, Apply/rollback có thể khởi động Firecrawl, tăng giới hạn và thử chung cho tới khi xác minh trần RAM được thực thi. Không tự sửa boot flags hoặc reboot. SearXNG riêng cũng cần cửa sổ duyệt khi thử tải; bind loopback, không mở cổng quản trị. Dịch vụ bị khóa vẫn xem được báo cáo cũ và lý do khóa.

## 7. Tiêu chí nghiệm thu

1. Với fixture Pi độc lập, dashboard trên Windows/Linux hiển thị đúng Pi; Pi mất kết nối, dịch vụ chưa cài, engine lỗi một phần và mẫu cũ tạo các trạng thái khác nhau. Không có tra cứu/crawl phát sinh chỉ vì mở trang. Hai phiên đọc cùng lúc không nhân đôi vòng lấy mẫu.
2. Phiên dashboard đọc được nhưng gọi API ghi trực tiếp bị từ chối. Grant hết hạn, logout, thiếu credential hoặc origin sai đều không đổi runtime. Controller từ chối ngoài allowlist ngay cả khi bỏ qua UI. Không có thao tác nào nhắm được vào 9Router hoặc Netnut Rotator.
3. Preview cũ bị từ chối sau thay đổi từ phiên thứ hai. Hai yêu cầu cạnh tranh chỉ một thao tác được nhận; gửi lặp không tạo thêm restart. Apply lỗi trả đúng kết quả rollback; khởi động lại controller giữa Apply không nhân đôi tác động. Stop không vô tình bật lại dịch vụ.
4. Xem live, pause, nối lại sau rotation và export đều không rò secret, query hoặc nội dung crawl. Tra operation/job cho thấy nguồn và khoảng thiếu thực tế; rời panel đóng luồng đọc. Audit liên kết được preview, actor, probe, rollback và kết quả cuối.
5. Host thiếu memory controller vẫn dùng được trang; các đường start/rollout/rollback Firecrawl không vượt khóa. Báo cáo thiếu gate hoặc bị dừng sớm không mở khóa rollout. Đổi digest hoặc config làm mất liên kết chứng nhận cũ.
6. Kiểm thử chức năng bằng fixture tách biệt trước, gồm hai phiên, lỗi nguồn dữ liệu và thao tác đồng thời. Nghiệm thu tải thật là bước riêng trong cửa sổ được duyệt; test UI/API đạt không phải bằng chứng Pi đủ RAM. Không thay đổi hành vi các trang dashboard hiện có.
