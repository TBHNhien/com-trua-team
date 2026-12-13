# 🍱 Cơm Trưa Team

* **🌐 Live App:** https://com-trua-team.pages.dev
* **📖 Hướng dẫn chi tiết (kèm 8 ảnh tô đỏ từng bước `B1 → B2 → B3`):** [HUONG_DAN_CHI_TIET.md](./HUONG_DAN_CHI_TIET.md)

Ứng dụng đặt cơm trưa nội bộ công ty chạy **100% miễn phí** trên **Cloudflare Pages + Cloudflare Workers (Hono) + Cloudflare D1 (SQLite)** với đầy đủ:
- Đăng nhập / Đăng ký bằng Email + Quên mật khẩu gửi Email (Resend)
- Phân quyền chuẩn 3 cấp (`Admin` / `Manager` / `Member`)
- Full CRUD thực đơn + Dán nhanh nhiều món
- Lưu lịch sử đặt món cá nhân + Bảng chốt đơn & 1-click Copy Zalo / Telegram Bot
- Nhật ký hệ thống (Audit Logs) cho Admin
- Màn hình Feedback báo lỗi tự nhận diện Màn hình, Trình duyệt và Hệ điều hành

## Chạy nhanh cục bộ
```bash
npm install
npm run db:migrate:local
npm run cf:dev
```
Mở trình duyệt tại `http://localhost:8788` (tài khoản đầu tiên đăng ký tự động nhận quyền **Admin**).
