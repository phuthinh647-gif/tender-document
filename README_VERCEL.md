# CBC Web App — Gói Triển Khai Chuẩn Vercel (41 Bộ Hồ Sơ Số)

## Cấu trúc thư mục
- `index.html`: Vỏ ứng dụng 8 phân hệ (đã rút gọn từ 6,03 MB xuống ~1,5 MB, không còn nhúng khối hồ sơ số).
- `vercel.json`: Cấu hình CDN cache dài hạn cho ảnh `.webp`/engine và bảo mật iframe cùng nguồn (`SAMEORIGIN`).
- `dossiers/viewer.html`: Trình xem hồ sơ số dùng chung cho cả 41 bộ (tải lười 1 bộ mỗi lần, tự giải phóng RAM khi chuyển bộ).
- `dossiers/shared/dossier-engine.css` & `dossier-engine.js`: Style in A4, đồng bộ dự án/logo (`cbcHostBridge`) và khóa in quyền Admin.
- `dossiers/manifest.json`: Danh mục 41 bộ hồ sơ (Phân hệ 5 QA-QC: 3 bộ • Phân hệ 6 Thuyết minh: 7 bộ • Phân hệ 7 Hồ sơ ME: 11 Điện + 20 Cơ).
- `dossiers/items/hs01.html` … `hs41.html`: Từng bộ hồ sơ độc lập.
- `dossiers/assets/*.webp`: Toàn bộ hình ảnh đã khử trùng lặp và nén sang WebP.

## Cách triển khai lên Vercel
1. Giải nén file `.zip` này thành 1 thư mục dự án.
2. Push lên GitHub rồi import vào **Vercel** (Framework Preset: `Other`, không cần lệnh build), hoặc chạy `vercel --prod` ngay trong thư mục gốc.
3. Lưu ý: Do trình duyệt chặn `fetch()` ở giao thức `file://`, nếu chạy thử trên máy tính cá nhân hãy mở qua HTTP server cục bộ (VD: `npx serve .` hoặc VS Code Live Server).

