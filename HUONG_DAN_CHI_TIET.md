# 🍱 Cơm Trưa Team — Hướng Dẫn Chi Tiết Từ A–Z (Cloudflare Workers + Pages + D1 Miễn Phí 100%)

* **🌐 Trang web đang chạy Live:** https://com-trua-team.pages.dev
* **📦 Mã nguồn GitHub (auto-deploy):** https://github.com/TBHNhien/com-trua-team
* **🗄️ Cloudflare D1 Database:** `com-trua-db` (`25ead108-37e1-418d-8660-7bcbd9a18357`, khu vực Asia-Pacific)

Ứng dụng đặt cơm trưa nội bộ cho công ty chạy **hoàn toàn miễn phí** trên hệ sinh thái Cloudflare (**không cần thuê VPS**), tích hợp đầy đủ:
* **Đăng nhập / Đăng ký bằng Email** (mã hóa mật khẩu chuẩn `PBKDF2-SHA256`, cookie `HttpOnly`).
* **Quên mật khẩu gửi Email** qua Resend API (gói Free 3.000 mail/tháng) + cơ chế dự phòng mã 6 số cho Admin.
* **Phân quyền chuẩn 3 cấp (RBAC):** `Admin` / `Manager` / `Member` kiểm tra chặt ở cả Backend lẫn Frontend.
* **Full CRUD thực đơn** (thêm, sửa, đánh dấu hết món, xóa, dán nhanh nhiều món).
* **Lưu lịch sử đặt món cá nhân** theo tháng & trạng thái thanh toán.
* **Màn hình Nhật ký hệ thống (Audit Logs)** ghi lại mọi thao tác kèm thời gian, người dùng và IP.
* **Màn hình Feedback báo lỗi** tự động bắt **Màn hình gặp lỗi, Trình duyệt, Hệ điều hành, Kích thước màn hình**.
* **Thông báo nhóm Telegram tự động** & **1-click Copy dán Zalo**.

---

## 1. Kiến trúc hệ thống & Hạn mức Miễn phí (Free Tier)

| Thành phần | Công nghệ sử dụng | Hạn mức miễn phí |
| :--- | :--- | :--- |
| **Frontend (UI/UX)** | React 19 + TypeScript + Tailwind CSS v4 (Vite) | **Cloudflare Pages:** Không giới hạn băng thông & static requests |
| **Backend (API + Auth)** | Hono trên **Cloudflare Pages Functions** (Cloudflare Workers) | **100.000 request / ngày** |
| **Database** | **Cloudflare D1** (SQLite Serverless) | **5 GB**, **5 triệu lượt đọc / ngày**, **100.000 lượt ghi / ngày** |
| **Email Quên mật khẩu** | **Resend API** (HTTPS thuần từ Worker) | **3.000 email / tháng** miễn phí |
| **Thông báo nhóm** | **Telegram Bot API** + **1-click Copy Zalo** / Webhook | Miễn phí 100% |

### Ma trận Phân quyền (RBAC)

| Chức năng | `Admin` (Quản trị viên) | `Manager` (Quản lý đặt cơm) | `Member` (Nhân viên) |
| :--- | :---: | :---: | :---: |
| Xem thực đơn, đặt món & tự hủy món của mình khi đơn mở | ✅ | ✅ | ✅ |
| Xem lịch sử đặt món & chi tiêu cá nhân | ✅ | ✅ | ✅ |
| Gửi Feedback báo lỗi (tự bắt trình duyệt / OS / màn hình) | ✅ | ✅ | ✅ |
| **Full CRUD thực đơn** (thêm/sửa/ẩn/xóa/dán nhanh) | ✅ | ✅ | ❌ |
| Đổi tên quán, giờ chốt, STK, chốt/mở đơn, tick thu tiền | ✅ | ✅ | ❌ |
| Gửi thông báo Telegram / Đặt hộ nhân viên khác | ✅ | ✅ | ❌ |
| Xem & cập nhật trạng thái xử lý Feedback toàn công ty | ✅ | ✅ | ❌ |
| **Quản lý Phân quyền (đổi role, khóa/mở tài khoản)** | ✅ | ❌ | ❌ |
| **Xem Nhật ký hệ thống (Audit Logs + IP)** | ✅ | ❌ | ❌ |

> **Thiết lập Admin đầu tiên:** Tài khoản đầu tiên đăng ký trên hệ thống (hoặc tài khoản có email khớp biến môi trường `ADMIN_EMAIL`) sẽ **tự động nhận quyền `Admin`**. Các tài khoản đăng ký sau mặc định là `Member`, sau đó Admin có thể nâng quyền thành `Manager` hoặc `Admin` bất cứ lúc nào.

---

## 2. Hướng dẫn thao tác trên Web (Kèm hình chụp tô đỏ `B1 → B2 → B3`)

### Bước 1: Đăng nhập bằng Email / Tạo tài khoản / Quên mật khẩu
1. **B1:** Chọn tab **`Đăng nhập`** hoặc **`Tạo tài khoản`** (tài khoản đầu tiên tự thành **Admin**).
2. **B2:** Nhập **Email công ty** và **Mật khẩu**.
3. **B3:** Nếu quên mật khẩu, bấm **`Quên mật khẩu?`** để gửi mã 6 số + link khôi phục về email.
4. **B4:** Bấm **`Đăng nhập bằng Email`**. *(Nếu gặp lỗi đăng nhập, có sẵn nút Báo lỗi ở cuối màn hình).*

![Bước 1: Đăng nhập và Quên mật khẩu](docs/images/buoc-5-dang-nhap-quen-mk.png)

---

### Bước 2: Xem thực đơn & Chọn món ăn
1. **B1:** Lọc nhanh theo danh mục (`Tất cả`, `Cơm chính`, `Món nước & Bún`, `Món chay`, `Đồ uống`) hoặc tìm kiếm ở ô góc phải.
2. **B2:** Bấm nút **`+ Đặt món`** trên món bạn muốn ăn.
3. **B3:** Sau khi đặt xong, bấm tab **`Đã đặt`** trên thanh menu để xem toàn bộ đơn của team.

![Bước 2: Xem thực đơn và chọn món](docs/images/buoc-1-thuc-don.png)

---

### Bước 3: Chọn ghi chú nhanh & Xác nhận đặt
1. **B1:** Tên người đặt tự động lấy từ tài khoản đang đăng nhập *(Quản lý/Admin có thể đổi tên để đặt hộ đồng nghiệp)*.
2. **B2:** Bấm chọn nhanh các thẻ ghi chú (`Ít cơm`, `Không hành`, `Thêm ớt`, `Để riêng nước mắm`...) hoặc tự gõ yêu cầu riêng.
3. **B3:** Bấm nút cam **`Xác nhận đặt`** — đơn được lưu ngay vào Database D1, ghi Audit Log và tự báo Telegram nếu đang bật.

![Bước 3: Xác nhận đặt món nhanh](docs/images/buoc-2-dat-mon.png)

---

### Bước 4: Xem bảng tổng hợp chốt đơn & Copy dán nhóm Zalo
1. **B1:** Chuyển qua lại giữa **`Gom theo món`** (để đọc cho quán), **`Theo người`** (để thu tiền & tick `Đã CK`) và **`Chi tiết`**.
2. **B2:** Hệ thống tự cộng tổng số phần từng món và gom sẵn mọi ghi chú riêng của từng người.
3. **B3:** Bấm **`Copy chốt đơn gửi Zalo`** (1 click) rồi dán thẳng vào nhóm Zalo công ty.

![Bước 4: Tổng hợp theo món và copy chốt đơn Zalo](docs/images/buoc-3-tong-hop-zalo.png)

---

### Bước 5: Xem Lịch sử đặt món & Chi tiêu cá nhân
1. **B1:** Bấm tab **`Lịch sử của tôi`** trên thanh menu.
2. **B2:** Lọc theo **Tháng** hoặc trạng thái **Đã thanh toán / Chưa thanh toán**.
3. **B3:** Xem nhanh 4 ô thống kê: **Tổng số phần**, **Tổng chi tiêu**, **Đã thanh toán**, **Chưa thanh toán** cùng danh sách chi tiết từng ngày.

![Bước 5: Lịch sử đặt món cá nhân](docs/images/buoc-6-lich-su-ca-nhan.png)

---

### Bước 6: Màn hình Feedback / Báo lỗi (Tự bắt Trình duyệt, OS & Màn hình)
1. **B1:** Khi bấm tab **`Báo lỗi / Feedback`**, hệ thống tự động nhận diện **Trình duyệt** (`Google Chrome`, `Edge`, `Safari`, `Zalo`...), **Hệ điều hành** (`Windows 10/11`, `macOS`, `iOS`, `Android`...) và **Kích thước màn hình**.
2. **B2:** Chọn **Màn hình gặp lỗi** (tự điền sẵn màn hình bạn vừa mở), **Phân loại** và **Mức độ nghiêm trọng**, rồi mô tả chi tiết lỗi.
3. **B3:** Bấm **`Gửi Feedback tới Admin`** — theo dõi tiến độ xử lý & phản hồi của Admin ngay bên dưới.

![Bước 6: Màn hình Feedback báo lỗi](docs/images/buoc-7-feedback-bao-loi.png)

---

### Bước 7: Quản trị — Full CRUD Thực đơn, Phân quyền, Nhật ký (Audit Logs) & Xử lý Feedback
Chỉ hiển thị với tài khoản có quyền **`Admin`** hoặc **`Manager`**:
1. **B1:** Chuyển giữa 4 khu vực quản trị:
   * **`Thực đơn & Phiên`:** Chốt/mở đơn, gửi Telegram / Copy Zalo, **Full CRUD thực đơn** (thêm, sửa ✏️, hết món 👁️, xóa 🗑️, **Dán nhanh nhiều món** dạng `Cơm sườn - 45k`).
   * **`Phân quyền` *(chỉ Admin)*:** Đổi quyền `Admin` / `Manager` / `Member`, khóa/mở tài khoản, xem mã đặt lại mật khẩu đang chờ.
   * **`Nhật ký (Logs)` *(chỉ Admin)*:** Theo dõi mọi hoạt động hệ thống kèm thời gian (giờ VN), người thực hiện, chi tiết và IP.
   * **`Feedback lỗi`:** Xem toàn bộ lỗi nhân viên gửi kèm trình duyệt/OS/màn hình, đổi trạng thái (`Đang xử lý` / `Đã sửa xong`) và trả lời phản hồi.
2. **B2:** Trên màn hình **Nhật ký (Logs)**, lọc theo nhóm hành động (`Đăng nhập`, `Đặt món`, `Thực đơn`, `Phân quyền`, `Feedback`) hoặc tìm theo tên, email, IP.
3. **B3:** Xem bảng **Audit Logs** chi tiết theo thời gian thực.

![Bước 7: Quản trị phân quyền và Nhật ký hệ thống Audit Logs](docs/images/buoc-8-phan-quyen-audit-logs.png)

---

## 3. Cấu hình gửi Email Quên mật khẩu miễn phí (Resend — 2 phút)

Mặc định nếu chưa cấu hình Email API, tính năng **Quên mật khẩu** vẫn tạo mã 6 số để **Admin** xem trong `Quản trị → Phân quyền` (hoặc nhận qua Telegram) và gửi cho nhân viên.

Để hệ thống **tự động gửi email đặt lại mật khẩu thẳng vào hộp thư nhân viên (miễn phí 3.000 email/tháng)**:
1. Đăng ký tài khoản miễn phí tại **https://resend.com**.
2. Vào mục **API Keys** → bấm **Create API Key** → copy khóa dạng `re_xxxxxxxxxxxx`.
3. Vào **Cloudflare Dashboard → Workers & Pages → `com-trua-team` → Settings → Variables and Secrets** → thêm các biến (chọn loại **Secret**):
   * `RESEND_API_KEY`: Khóa API vừa tạo từ Resend
   * `MAIL_FROM`: `Com Trua Team <onboarding@resend.dev>` *(hoặc email tên miền riêng nếu bạn đã verify domain trên Resend)*
   * `APP_URL`: `https://com-trua-team.pages.dev`
   * `ADMIN_EMAIL` *(tùy chọn)*: Email luôn được tự động gán quyền Admin
4. Vào tab **Deployments** → bấm `...` → **Retry deployment** để áp dụng biến môi trường mới.

---

## 4. Cấu hình gửi thông báo tự động vào Telegram / Zalo

### Telegram Bot (Miễn phí 100%)
1. Nhắn **`@BotFather`** trên Telegram → gửi `/newbot` → lấy **`TELEGRAM_BOT_TOKEN`**.
2. Thêm Bot vào nhóm đặt cơm → nhắn 1 tin bất kỳ → mở `https://api.telegram.org/bot<TOKEN>/getUpdates` lấy số âm `"chat":{"id":-100...}` làm **`TELEGRAM_CHAT_ID`**.
3. Thêm `TELEGRAM_BOT_TOKEN` và `TELEGRAM_CHAT_ID` vào **Cloudflare Pages → Settings → Variables and Secrets** → Retry deployment.
4. Vào `Quản trị → Thực đơn & Phiên` → bấm **`Test kết nối Bot`**.

### Zalo
* Dùng trực tiếp nút **`Copy lời mời dán Zalo`** và **`Copy chốt đơn gửi Zalo`** (1 click).
* Nếu công ty có webhook trung gian đẩy vào nhóm Zalo (n8n / Make / Zalo Bot), thêm biến **`ZALO_WEBHOOK_URL`** trên Cloudflare Pages.

---

## 5. Chạy thử Local & Triển khai lại

```powershell
# Cài thư viện
npm install

# Áp dụng migrations D1 cục bộ (0001 + 0002)
npm run db:migrate:local

# Chạy Fullstack local tại http://localhost:8788
npm run cf:dev
```

Mỗi khi sửa code và chạy `git push origin main`, **Cloudflare Pages tự động build & deploy trong ~25 giây**, và cơ chế `ensureSchema` trong backend sẽ tự đồng bộ các bảng mới lên D1 Production an toàn không mất dữ liệu cũ.

---

## 6. Danh sách REST API (Backend Cloudflare Workers)

| Nhóm | Method & Endpoint | Quyền | Chức năng |
| :--- | :--- | :--- | :--- |
| **Auth** | `GET /api/auth/me` | Public | Kiểm tra phiên đăng nhập hiện tại |
| **Auth** | `POST /api/auth/register` | Public | Đăng ký email (tài khoản đầu tiên thành Admin) |
| **Auth** | `POST /api/auth/login` / `logout` | Public | Đăng nhập / Đăng xuất (HttpOnly Cookie) |
| **Auth** | `POST /api/auth/forgot-password` | Public | Tạo mã 6 số & gửi Email đặt lại mật khẩu |
| **Auth** | `POST /api/auth/reset-password` | Public | Đổi mật khẩu bằng mã 6 số hoặc link email |
| **Đặt cơm** | `GET /api/today` / `POST /api/orders` | Member+ | Xem thực đơn & đặt cơm (gắn `user_id`) |
| **Đặt cơm** | `DELETE /api/orders/:id` | Chủ đơn / Staff | Hủy đơn (nhân viên chỉ hủy đơn mình khi mở) |
| **Lịch sử** | `GET /api/my-history` | Member+ | Lịch sử đặt món & chi tiêu cá nhân |
| **Quản trị** | `POST / PATCH / DELETE /api/admin/menu` | Manager, Admin | Full CRUD thực đơn + `POST /api/admin/menu/bulk` |
| **Quản trị** | `PATCH /api/admin/session` / `POST /api/admin/notify` | Manager, Admin | Sửa phiên, chốt/mở đơn, gửi Telegram |
| **Phân quyền** | `GET /api/admin/users` & `PATCH /api/admin/users/:id` | **Chỉ Admin** | Xem danh sách user, đổi role, khóa/mở TK |
| **Audit Logs** | `GET /api/admin/logs` | **Chỉ Admin** | Xem & lọc nhật ký toàn bộ hệ thống + IP |
| **Feedback** | `POST /api/feedback` & `GET /api/feedback/mine` | Public / Member+ | Gửi báo lỗi kèm trình duyệt/OS/màn hình |
| **Feedback** | `GET / PATCH /api/admin/feedbacks` | Manager, Admin | Xem & cập nhật trạng thái + phản hồi lỗi |
