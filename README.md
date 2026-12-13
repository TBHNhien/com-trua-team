# 🍱 Cơm Trưa Team

* **🌐 Live Demo:** https://com-trua-team.pages.dev
* **📖 Hướng dẫn chi tiết (kèm ảnh tô đỏ các bước `1 → 2 → 3`):** [HUONG_DAN_CHI_TIET.md](./HUONG_DAN_CHI_TIET.md)

Ứng dụng đặt cơm trưa văn phòng (nhân viên đặt món dựa trên thực đơn **Full CRUD** do Admin quản lý) chạy **100% miễn phí** trên **Cloudflare Pages + Cloudflare Workers (Hono) + Cloudflare D1 (SQLite)**, hỗ trợ gửi thông báo nhóm qua **Telegram Bot** và **1-click Copy Zalo**.

## Chạy nhanh cục bộ
```bash
npm install
npm run db:migrate:local
npm run cf:dev
```
Mở trình duyệt tại `http://localhost:8788` (PIN quản trị mặc định: `1234`).
