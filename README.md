# 🍱 Cơm Trưa Team

Ứng dụng đặt cơm trưa văn phòng chạy **100% miễn phí** trên **Cloudflare Pages + Cloudflare Workers (Hono) + Cloudflare D1 (SQLite)**, hỗ trợ gửi thông báo nhóm qua **Telegram Bot** và **1-click Copy Zalo**.

👉 Xem hướng dẫn chi tiết từng bước (kèm ảnh minh họa tô đỏ `1 → 2 → 3`) tại: **[HUONG_DAN_CHI_TIET.md](./HUONG_DAN_CHI_TIET.md)**

## Chạy nhanh cục bộ
```bash
npm install
npm run db:migrate:local
npm run cf:dev
```
Mở trình duyệt tại `http://localhost:8788` (PIN quản trị mặc định: `1234`).
