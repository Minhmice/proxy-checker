# Netnut Rotator Rust — thiết kế bản Codex-only

## Mục tiêu và phạm vi

- Ứng dụng Rust mới, độc lập với bản Next.js. Repo này chỉ chứa tài liệu thiết kế và hành vi cũ để đối chiếu; không sửa, không cần chạy Next.js và không nhập dữ liệu cũ.
- Desktop chạy nền trên macOS và Windows, có icon menu bar/system tray. Cửa sổ desktop và trình duyệt local dùng chung dashboard: trạng thái Codex, token hôm nay, lưu lượng usage đã ghi và nút **Settings** ngay trên navbar.
- Chỉ đọc quota và thay đổi tài khoản `codex` trên một 9Router do người dùng cấu hình. Không ghi vào Antigravity, Claude, proxy hoặc chính sách định tuyến. Không sửa hoặc triển khai thêm endpoint trên 9Router.
- Tự rotate theo quota session. Số slot mục tiêu là **2** mặc định, **3** chỉ khi người dùng chủ động chọn trong Settings. Không tự tăng hoặc giảm mục tiêu theo RPM.

## Runtime và giao diện

Một tiến trình Rust giữ lịch chạy, client 9Router, trạng thái và HTTP server chỉ bind loopback. Desktop mở dashboard bằng WebView hệ thống khi cần; đóng cửa sổ giải phóng WebView, icon tray và scheduler vẫn chạy. Trình duyệt local truy cập cùng dashboard; không có web công khai hoặc 9Router riêng. Thoát từ tray thì dừng tiến trình. Tự mở khi đăng nhập là tùy chọn của ứng dụng, không chạy trước khi đăng nhập.

Dashboard chỉ có tổng token hôm nay, lưu lượng usage đã ghi, slot mục tiêu/thực tế, thời điểm kiểm tra và trạng thái rotation. Menu tray mở dashboard/Settings hoặc thoát. Settings gồm URL, credential 9Router, bật/tắt rotation, chu kỳ chạy, slot mục tiêu và tự mở khi đăng nhập. Tắt rotation ngừng lên lịch ghi mới, không tắt toàn bộ tài khoản. UI báo thao tác đã lên lịch, đang xác minh hoặc bị hoãn; không báo thành công trước readback.

Chặn mở hai engine cùng lúc trong cùng phiên bản cài đặt bằng khóa tiến trình hệ điều hành. Không có khóa phân tán; chỉ một app được quản lý cùng một 9Router. Rotation mặc định tắt khi cài mới và khi đổi đích router. Chỉ bật trên tài khoản người dùng có quyền quản lý. Engine lấy cấu hình một lần mỗi chu kỳ, không ghi sang đích mới giữa một handoff. Không cho đổi đích khi chu kỳ đang chạy hoặc journal đích cũ chưa được xác minh; hiển thị lý do.

Dashboard local yêu cầu ghép phiên qua mã một lần do desktop hiển thị; không đưa credential 9Router vào URL, browser storage, JSON phản hồi hoặc log. Cookie phiên `HttpOnly`, `SameSite=Strict`; HTTP server từ chối `Host` không thuộc loopback, không cấp CORS và từ chối ghi nếu `Origin` khác dashboard. Lưu credential trong kho bí mật hệ điều hành; dùng HTTPS với kiểm tra chứng chỉ mặc định cho 9Router từ xa, HTTP chỉ cho đích loopback. Settings, ngưỡng theo lần kích hoạt và journal handoff lưu bền vững trong vùng dữ liệu riêng của app.

## Quyết định rotation và xử lý lỗi

Tách hàm lập kế hoạch thuần dữ liệu khỏi đọc quota, ghi 9Router và lưu journal. Cấu hình mục tiêu giới hạn ở `2` hoặc `3`. Thiếu danh sách tài khoản, trạng thái `isActive` không đọc được, journal không ghi được hoặc đang có handoff chưa xác minh: không bắt đầu ghi mới. Trạng thái lúc khởi động có trên 3 Codex active không bị tự cắt; báo cần người vận hành reconcile trước.

1. Đọc danh sách Codex và quota session của slot đang chạy trước. Đúng số slot mục tiêu và tất cả đều khỏe thì kết thúc vòng, không hỏi quota dự phòng. Chỉ đọc dự phòng nếu có thể lấp slot trống hoặc bắt đầu handoff trong vòng đó; dùng quota đọc trong chính vòng đó, giới hạn tối đa 4 lượt gọi quota đồng thời. Không dùng weekly quota, cache token, RPM hay lịch sử để chọn tài khoản.
2. Mỗi lần kích hoạt có một ngưỡng ngẫu nhiên đều trong các số nguyên `5–10%`, lưu qua restart đến khi xác nhận inactive. Tài khoản active có session quota chạm ngưỡng hoặc lỗi tài khoản mới được xác nhận thì cần thay. Không coi timeout, lỗi mạng, số không hợp lệ hoặc lỗi đọc quota là `0%`. Quota `0%` hợp lệ là cạn quota; phản hồi giới hạn tạm thời không phải lý do retry ghi liên tục.
3. Ứng viên phải đang inactive, không có lỗi tài khoản và quota session mới `>20%`. Ưu tiên quota cao nhất, rồi thời gian reset sớm nhất, rồi ID để kết quả ổn định. Không có ứng viên thì giữ tài khoản cũ. Nếu thiếu slot nhưng quota của một slot hiện có không đọc được, chỉ lấp slot trống; không tắt slot không rõ trạng thái.
4. Handoff thông thường: ghi ý định và ngưỡng vào journal, bật ứng viên, đọc lại `isActive`, rồi mới tắt tài khoản cũ và đọc lại lần nữa. Nếu kết quả ghi không rõ vì timeout/crash, vòng sau đọc lại 9Router trước, tiếp tục đúng handoff đã lưu; không mở ứng viên khác để thử lại. Không công bố handoff hoàn tất khi chưa xác nhận cả hai phía. Một chu kỳ sai lệch không làm tạo thêm lịch chạy song song.

### Giới hạn số slot và chỉnh tay

- Không gửi lệnh bật nếu lần đọc hợp lệ gần nhất có 3 tài khoản active. Ở mục tiêu 2, handoff có thể tạm thời bật tài khoản thứ ba trước khi tắt tài khoản cũ. Không giữ slot tăng cường nếu người dùng chưa chọn mục tiêu 3 và handoff hoàn tất.
- Người dùng chọn mục tiêu 3 thì engine đang bật có thể bổ sung đúng một slot bằng cùng điều kiện chọn ứng viên. Nếu đủ 3 và một slot cần thay, báo hoãn: không tạo slot thứ tư và không tắt trước khi có người thay. Người vận hành có thể hạ mục tiêu về 2 để xử lý, sau đó chọn 3 lại nếu cần.
- Khi có đúng 3 slot thực tế, người dùng phải xác nhận hạ còn 2 trong Settings, kể cả khi mục tiêu mặc định đã là 2. Ngoại lệ: handoff đã lưu journal tiếp tục theo quy tắc handoff, không cần xác nhận mới. Khi hạ slot, giữ hai slot có quota session mới, trên ngưỡng và không có lỗi; nếu có nhiều lựa chọn, ưu tiên bỏ slot tăng cường. Tắt slot đã chọn chỉ sau khi đọc snapshot `pending.byAccount` hợp lệ ngay trước khi ghi và xác nhận không có request cho ID đó. Theo contract upstream, ID vắng mặt trong một map hợp lệ nghĩa là không có request; thiếu map hoặc bản router không hỗ trợ thì không tắt. Nếu không có slot đáp ứng, giữ nguyên và hiển thị lý do. Pending là snapshot, không phải khóa drain: request có thể đến giữa kiểm tra và lệnh tắt, nên không bảo đảm scale-down không gián đoạn.
- Đổi mục tiêu không chỉnh `fill-first` hay `round-robin`. Nếu đọc được Codex dùng `fill-first`, UI cảnh báo thêm slot tăng dự phòng chứ không đảm bảo chia tải; nếu không đọc được, báo không rõ chiến lược. Không chặn thao tác chỉ vì thiếu thông tin định tuyến đó.

Scheduler single-flight: không nhân job từ nút mở Settings, từ dashboard hay sau sleep. Dùng timeout có giới hạn, không chạy bù các tick bị bỏ lỡ. Khi máy thức lại hoặc 9Router online trở lại, đọc inventory mới và reconcile journal trước khi ghi. Lỗi đọc giữ snapshot cũ có nhãn stale; ghi lỗi hoặc không rõ kết quả không nới giới hạn slot.

## Token và RPM hiển thị

Dùng `GET /api/usage/stats?period=today` trên router đã cấu hình. **Token hôm nay** là `totalPromptTokens + totalCompletionTokens` theo ngày của 9Router, không cộng lại cached tokens. **Usage ghi nhận/phút** lấy `last10Minutes` ở bucket phút vừa kết thúc (phần tử áp chót), cho **toàn 9Router**, không gắn nhãn RPM Codex hoặc RPM đầu vào. Bucket hiện tại chưa đủ phút; dữ liệu có thể ghi trễ và bỏ sót request chưa hoàn thành. Thiếu bucket hoặc trường `requests` thì hiện không khả dụng, không thay bằng 0. Nếu snapshot cũ, hiện thời điểm lần lấy thành công cuối cùng.

Browser và WebView dùng chung một snapshot; khi trang hiện, lấy dữ liệu ngay rồi giới hạn fetch upstream tối đa một lần mỗi 60 giây cho mọi UI. Ẩn hoặc đóng hết UI thì không poll token/RPM; scheduler vẫn chạy quota. Chỉ giữ status và các số đếm cần hiển thị; không lưu prompt hay raw usage response. Lần cần kiểm tra pending để thu hẹp slot phải đọc mới, không dùng snapshot phục vụ UI.

Bằng chứng upstream: [route `usage/stats`](https://github.com/decolua/9router/blob/master/src/app/api/usage/stats/route.js), [cách gom `last10Minutes` và `pending`](https://github.com/decolua/9router/blob/master/src/lib/db/repos/usageRepo.js), [chọn `round-robin` hoặc `fill-first`](https://github.com/decolua/9router/blob/master/src/sse/services/auth.js). Đây là contract từ upstream `master`, chưa chứng minh instance thật cùng phiên bản; dùng phản hồi mẫu và kiểm tra chỉ đọc trên đích được phép trước khi bật ghi. Không dùng request details bị giới hạn lưu làm nguồn điều khiển. Không có autoscaling theo tải trong phạm vi này.

## Tiêu chí nghiệm thu

- Fixture Codex: đủ slot khỏe không đọc quota dự phòng; tuần không ảnh hưởng xếp hạng; đúng ranh giới `5–10%` và `>20%`; không có ứng viên thì giữ incumbent; lỗi đọc quota khác quota 0% thật. Không phát sinh request quota hay ghi trạng thái cho provider khác.
- Fixture ghi: xác nhận bật trước khi tắt ở mục tiêu 2; restart sau write timeout không bật lần hai; tắt thất bại không báo handoff thành công; đủ 3 slot thì hoãn handoff, không bật slot thứ tư hoặc tắt trước; hạ mục tiêu nhưng thiếu pending, pending dương hoặc thiếu hai slot khỏe thì không retire slot. RPM cao, thấp, stale hoặc mất dữ liệu đều không đổi mục tiêu.
- Fixture UI/API: dữ liệu số hợp lệ, không khả dụng và stale phân biệt được; RPM bỏ bucket chưa đủ phút; hai UI cùng hiện không nhân lượt fetch; khi ẩn cả hai không có lượt poll token/RPM theo lịch. Settings từ origin khác không ghi được; không trả bí mật cho UI.
- Rust Anything dùng làm công cụ đối chiếu các ca rotation giữ nguyên, trên fixture TypeScript/Rust chạy offline; không đính kèm vào bản phát hành, không replay request thật. Luật 3 slot, bảo vệ pending và cách đọc usage có ca nghiệm thu riêng.
- Chạy bản đóng gói trên macOS và Windows: đóng cửa sổ mà rotation còn hoạt động, thoát thì dừng, tránh trùng engine, resume không chạy bù, Settings mở được từ navbar/tray. Đo RAM/CPU khi ẩn và số request trên chu kỳ khỏe; ghi kết quả thực tế, không giả định Rust tự làm request nhanh hơn.
