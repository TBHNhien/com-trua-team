# 🍱 Cơm Trưa Team — Hướng Dẫn Chi Tiết Từ A–Z (Cloudflare Workers + Pages + D1 Miễn Phí 100%)

* **🌐 Trang web đang chạy Live:** https://com-trua-team.pages.dev
* **📦 Mã nguồn GitHub:** https://github.com/TBHNhien/com-trua-team
* **🗄️ Cloudflare D1 Database:** `com-trua-db` (`25ead108-37e1-418d-8660-7bcbd9a18357`, khu vực Asia-Pacific)
* **🔑 Mã PIN Quản trị (Admin) mặc định:** `1234` *(nên đổi bằng biến `ADMIN_PIN` trong Cloudflare Pages → Settings → Variables and Secrets)*

Ứng dụng đặt cơm trưa cho team văn phòng chạy **hoàn toàn miễn phí** trên hệ sinh thái Cloudflare (**không cần thuê VPS**), tự động build & deploy mỗi khi `git push`, hỗ trợ **Full CRUD thực đơn**, **Database D1 (SQLite)** và **gửi thông báo vào nhóm Telegram / copy nhanh dán Zalo**.

---

## 1. Kiến trúc hệ thống & Hạn mức Miễn phí (Free Tier)

| Thành phần | Công nghệ sử dụng | Hạn mức miễn phí của Cloudflare |
| :--- | :--- | :--- |
| **Frontend (UI/UX)** | React 19 + TypeScript + Tailwind CSS v4 (Vite) | **Cloudflare Pages:** Không giới hạn băng thông & static requests |
| **Backend (API)** | Hono trên **Cloudflare Pages Functions** (Cloudflare Workers) | **100.000 request / ngày** (quá dư cho cả công ty hàng trăm người) |
| **Database** | **Cloudflare D1** (SQLite Serverless) | **5 GB** lưu trữ, **5 triệu lượt đọc / ngày**, **100.000 lượt ghi / ngày** |
| **Thông báo nhóm** | **Telegram Bot API** (miễn phí) + **1-click Copy Zalo** / Webhook | Miễn phí 100% |

### Cấu trúc thư mục mã nguồn
```text
com-trua-team/
├── docs/images/                 # Ảnh chụp màn hình hướng dẫn (đã tô đỏ bước 1 -> 2 -> 3)
├── functions/
│   └── api/[[route]].ts         # Backend API (Cloudflare Workers + Hono + D1 + Telegram)
├── migrations/
│   └── 0001_init.sql            # Schema database D1 (sessions, menu_items, orders, app_settings)
├── src/
│   ├── App.tsx                  # Trang chính (Thực đơn, bộ lọc, tìm kiếm, điều hướng)
│   ├── api.ts                   # Gọi REST API
│   ├── types.ts                 # Kiểu dữ liệu TypeScript
│   ├── utils.ts                 # Format tiền VNĐ, tạo nội dung tin nhắn Zalo
│   └── components/
│       ├── OrderModal.tsx       # Popup đặt món + chọn nhanh ghi chú (ít cơm, không hành...)
│       ├── SummaryBoard.tsx     # Bảng gom món đọc cho quán + bảng thu tiền theo người
│       └── AdminPanel.tsx       # Quản trị thực đơn, chốt đơn, bắn thông báo Telegram
├── wrangler.toml                # Cấu hình Cloudflare Pages + D1 Database
├── .dev.vars.example            # Mẫu biến môi trường chạy thử local
└── HUONG_DAN_CHI_TIET.md        # File hướng dẫn này
```

---

## 2. Hướng dẫn thao tác trên Web (Minh họa từng bước tô đỏ `1 → 2 → 3`)

### Bước 1: Xem thực đơn & Chọn món ăn
1. **B1:** Lọc nhanh theo danh mục (`Tất cả`, `Cơm chính`, `Món nước & Bún`, `Món chay`, `Đồ uống`) hoặc tìm kiếm ở ô góc phải.
2. **B2:** Bấm nút **`+ Đặt món`** trên món bạn muốn ăn.
3. **B3:** Sau khi đặt xong, bấm tab **`Đã đặt`** trên thanh menu để xem toàn bộ đơn của team.

![Bước 1: Xem thực đơn và chọn món](docs/images/buoc-1-thuc-don.png)

---

### Bước 2: Điền tên, chọn ghi chú nhanh & Xác nhận đặt
1. **B1:** Nhập **Tên của bạn** (trình duyệt tự động lưu lại cho các ngày hôm sau, không cần gõ lại).
2. **B2:** Bấm chọn nhanh các thẻ ghi chú quen thuộc (`Ít cơm`, `Không hành`, `Thêm ớt`, `Để riêng nước mắm`...) hoặc tự gõ yêu cầu riêng.
3. **B3:** Bấm nút cam **`Xác nhận đặt`** — đơn được lưu ngay vào Database D1 (và tự báo về nhóm Telegram nếu Admin đang bật).

![Bước 2: Điền thông tin và xác nhận đặt món](docs/images/buoc-2-dat-mon.png)

---

### Bước 3: Xem bảng tổng hợp chốt đơn & Copy dán nhóm Zalo
1. **B1:** Chuyển qua lại giữa **`Gom theo món`** (để đọc/gọi cho quán), **`Theo người`** (để thu tiền & tick đã chuyển khoản) và **`Chi tiết`**.
2. **B2:** Hệ thống tự cộng tổng số phần từng món và gom sẵn mọi ghi chú riêng của từng thành viên ngay bên dưới.
3. **B3:** Bấm nút **`Copy chốt đơn gửi Zalo`** (1 click) để copy toàn bộ danh sách đã trình bày đẹp sẵn emoji, rồi dán thẳng vào nhóm Zalo công ty.

![Bước 3: Xem tổng hợp theo món và copy chốt đơn Zalo](docs/images/buoc-3-tong-hop-zalo.png)

---

### Bước 4: Quản trị (Admin) — Chốt đơn, sửa thực đơn & Gửi thông báo Telegram
Vào tab **`Quản trị`** và nhập mã PIN (mặc định: **`1234`**, có thể đổi bằng biến `ADMIN_PIN` trên Cloudflare):

1. **B1:** Bấm **`Bắn lời mời (Telegram)`** — Bot sẽ tự gửi danh sách món hôm nay + giờ chốt + link web vào nhóm Telegram.
2. **B2:** Bấm **`Chốt & Báo tổng (Telegram)`** — Hệ thống vừa khóa đơn không cho đặt thêm, vừa gửi bảng tổng hợp món + số tiền + số tài khoản vào nhóm Telegram.
3. **B3:** Bấm **`Copy lời mời dán Zalo`** — Dùng khi team chat chủ yếu trên Zalo.
4. **B4:** Bấm **`Chốt đơn ngay` / `Mở lại đơn`** để khóa hoặc mở đặt cơm bất cứ lúc nào.

> Bên dưới bảng điều khiển Admin là khu vực **Quản lý thực đơn (Full CRUD)**:
> * **Thêm mới (Create):** Thêm từng món (tên, giá, mô tả, danh mục, emoji) hoặc bấm **`Dán nhanh nhiều món`** để copy-paste nguyên danh sách món từ quán (dạng `Cơm sườn nướng - 45k`) nhập 1 lần.
> * **Xem & Lọc (Read):** Tự đồng bộ realtime lên trang Thực đơn cho toàn bộ nhân viên đặt món.
> * **Chỉnh sửa (Update):** Bấm biểu tượng **cây bút (✏️)** để sửa tên/giá/mô tả/danh mục, hoặc bấm biểu tượng **con mắt (👁️)** để đánh dấu *Hết món / Mở lại*.
> * **Xóa (Delete):** Bấm biểu tượng **thùng rác (🗑️)** để xóa món khỏi thực đơn.
> * Ngoài ra có thể sửa **Tên quán**, **Giờ chốt**, **Thông tin chuyển khoản (STK)**. Sang ngày mới, hệ thống tự tạo phiên mới và kế thừa thực đơn ngày gần nhất để đỡ mất công nhập lại.

![Bước 4: Trang Quản trị và gửi thông báo Telegram / Zalo](docs/images/buoc-4-quan-tri-telegram.png)

---

## 3. Chạy thử trên máy cá nhân (Local Development)

Mở PowerShell / Terminal tại thư mục dự án (`Desktop\com-trua-team`):

```powershell
# 1. Cài đặt thư viện
npm install

# 2. Tạo file biến môi trường local (tùy chọn, nếu muốn test Telegram ở local)
Copy-Item .dev.vars.example .dev.vars

# 3. Chạy migration khởi tạo bảng Database D1 cục bộ
npm run db:migrate:local

# 4. Build và chạy thử Fullstack (Frontend + Workers API + D1) tại http://localhost:8788
npm run cf:dev
```

---

## 4. Đẩy mã nguồn lên GitHub

1. Truy cập **https://github.com/new** và tạo một repository mới (ví dụ tên: **`com-trua-team`**), để **Public** hoặc **Private** đều được (không cần tick thêm README/.gitignore vì dự án đã có sẵn).
2. Chạy các lệnh sau trong thư mục dự án:

```powershell
git init
git add .
git commit -m "feat: khoi tao web dat com trua Cloudflare Workers + D1"
git branch -M main
git remote add origin https://github.com/<TEN_GITHUB_CUA_BAN>/com-trua-team.git
git push -u origin main
```

---

## 5. Triển khai miễn phí lên Cloudflare Pages + Database D1

### Bước 5.1 — Tạo Database D1 trên Cloudflare
1. Đăng nhập **https://dash.cloudflare.com**.
2. Ở menu bên trái, chọn **Storage & Databases** → **D1 SQL Database**.
3. Bấm **Create** → Đặt tên: **`com-trua-db`** → Chọn khu vực **Asia-Pacific (APAC)** để tốc độ tại Việt Nam nhanh nhất → Bấm **Create**.
4. Vào tab **Console** của database vừa tạo, dán nội dung file `migrations/0001_init.sql` vào và bấm **Execute** *(hoặc chạy lệnh `npx wrangler d1 migrations apply com-trua-db --remote` từ máy)*.
   - *Lưu ý:* Code backend cũng có cơ chế tự tạo bảng (`ensureSchema`) ở lần gọi đầu tiên nên rất an toàn.

### Bước 5.2 — Kết nối GitHub với Cloudflare Pages
1. Ở menu bên trái Cloudflare Dashboard, chọn **Compute (Workers)** → **Workers & Pages** → Bấm **Create** → Chuyển sang tab **Pages** → Bấm **Import an existing Git repository** (**Connect to Git**).
2. Kết nối tài khoản GitHub và chọn repository **`com-trua-team`**.
3. Điền cấu hình Build như sau:
   - **Project name:** `com-trua-team` *(tên miền miễn phí sẽ là `https://com-trua-team.pages.dev`)*
   - **Production branch:** `main`
   - **Framework preset:** `Vite` (hoặc `None`)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Bấm **Save and Deploy** và chờ khoảng ~30 giây để Cloudflare build xong.

### Bước 5.3 — Gắn (Bind) Database D1 vào Cloudflare Pages *(Rất quan trọng!)*
1. Vào project **`com-trua-team`** vừa deploy trên Cloudflare Pages → chọn tab **Settings** → **Bindings** (hoặc **Functions → D1 database bindings**).
2. Bấm **Add** → Chọn **D1 database**:
   - **Variable name:** `DB` *(bắt buộc viết hoa đúng chữ `DB`)*
   - **D1 database:** Chọn **`com-trua-db`**
3. Bấm **Save**.
4. Vào tab **Deployments** → bấm dấu `...` ở bản deploy mới nhất → chọn **Retry deployment** để áp dụng binding `DB` mới.

> Từ lúc này trở đi, **mỗi lần bạn sửa code và `git push` lên GitHub**, Cloudflare Pages sẽ **tự động build và cập nhật web trong ~20–30 giây**!

---

## 6. Cài đặt gửi thông báo tự động vào nhóm Telegram / Zalo

### Cách 1: Gửi tự động vào nhóm Telegram (Khuyên dùng — Miễn phí 100%, cài trong 2 phút)
1. **Tạo Bot Telegram:**
   - Mở Telegram, tìm **`@BotFather`** (có tích xanh) → bấm **Start**.
   - Gửi lệnh `/newbot` → đặt tên hiển thị (VD: `Com Trua Team Bot`) → đặt username kết thúc bằng `bot` (VD: `comtrua_team_bot`).
   - `@BotFather` sẽ trả về **HTTP API Token** dạng `123456789:ABCdefGHI...` → lưu lại làm **`TELEGRAM_BOT_TOKEN`**.
2. **Lấy `TELEGRAM_CHAT_ID` của nhóm đặt cơm:**
   - Tạo hoặc mở nhóm Telegram đặt cơm của team → **Thêm con bot vừa tạo vào nhóm**.
   - Nhắn 1 tin bất kỳ trong nhóm (VD: `/start` hoặc `hello bot`).
   - Mở trình duyệt và truy cập đường dẫn:
     `https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getUpdates`
   - Tìm dòng `"chat":{"id":-100xxxxxxxxxx,...}` — con số âm đó (VD: `-1001234567890` hoặc `-456789012`) chính là **`TELEGRAM_CHAT_ID`**.
3. **Nhập biến môi trường lên Cloudflare Pages:**
   - Vào Cloudflare Pages → project **`com-trua-team`** → **Settings** → **Variables and Secrets** → Bấm **Add** cho từng biến (chọn loại **Secret** cho các key bảo mật):
     - `ADMIN_PIN`: Mã PIN quản trị của bạn (VD: `2026`, mặc định là `1234`)
     - `TELEGRAM_BOT_TOKEN`: Token lấy từ `@BotFather`
     - `TELEGRAM_CHAT_ID`: ID nhóm Telegram (nhớ giữ nguyên dấu `-` ở đầu)
     - `APP_URL`: Link web của bạn (VD: `https://com-trua-team.pages.dev`)
   - Bấm **Save**, sau đó vào **Deployments** → **Retry deployment** 1 lần để áp dụng biến môi trường.
4. **Kiểm tra:** Mở web → tab **Quản trị** → nhập PIN → bấm **`Test kết nối Bot`**. Thấy tin nhắn nổ trong nhóm Telegram là xong!

### Cách 2: Dành cho team dùng Zalo
* **Không cần cấu hình (khuyên dùng nhất):** Dùng trực tiếp nút **`Copy lời mời dán Zalo`** (trong Quản trị) và nút **`Copy chốt đơn gửi Zalo`** (trong tab Đã đặt) — format đẹp sẵn emoji, chỉ mất 1 giây để dán vào nhóm Zalo.
* **Tự động qua Webhook (nâng cao):** Nếu công ty bạn có sẵn Zalo Bot Webhook / n8n / Make.com trung gian đẩy tin vào nhóm Zalo, chỉ cần thêm biến môi trường **`ZALO_WEBHOOK_URL`** trên Cloudflare Pages — Worker sẽ tự `POST` JSON `{ text, content, message }` sang webhook đó đồng thời với Telegram.

---

## 7. Danh sách REST API (Backend Cloudflare Workers)

| Method | Endpoint | Chức năng |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Kiểm tra trạng thái Worker |
| `GET` | `/api/today?date=YYYY-MM-DD` | Lấy thông tin phiên, thực đơn, đơn đã đặt và bảng tổng hợp |
| `POST` | `/api/orders` | Tạo đơn đặt cơm mới (kèm bắn thông báo nền qua `waitUntil`) |
| `DELETE` | `/api/orders/:id` | Hủy đơn đặt cơm |
| `PATCH` | `/api/orders/:id/paid` | *(Admin)* Đánh dấu đã/chưa chuyển khoản |
| `PATCH` | `/api/admin/session` | *(Admin)* Cập nhật tên quán, giờ chốt, STK, trạng thái mở/khóa |
| `POST / PATCH / DELETE` | `/api/admin/menu` | *(Admin)* Thêm, sửa, ẩn (hết món), xóa món ăn |
| `POST` | `/api/admin/notify` | *(Admin)* Gửi lời mời (`invite`), chốt tổng (`summary`), hoặc `test` Bot |
