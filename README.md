# PLIST + TAG Workspace (modular)

## Cấu trúc
- `index.html`: trang chính, tab PLIST và TAG.
- `pages/tag.html`: nội dung độc lập của công cụ TAG (được nạp trong iframe).
- `assets/css/main.css`: CSS giao diện PLIST/workspace.
- `assets/css/tag.css`: CSS riêng cho TAG.
- `assets/js/plist.js`: logic PLIST/XML/Mobileconfig.
- `assets/js/workspace.js`: chuyển tab và nút VoiceControlCommands.
- `assets/js/tag.js`: logic nhập/đổi tên/xuất tệp TAG.
- `scripts/`: thư mục dành cho tác vụ build/kiểm tra (không chứa mã runtime).

## Chạy
Mở `index.html` qua máy chủ tĩnh (khuyến nghị) để các đường dẫn CSS/JS/iframe hoạt động ổn định. Có thể dùng Netlify hoặc `python -m http.server 8000` tại thư mục này.

Video nền/khung video vẫn dùng URL Catbox đã cấu hình trong HTML.
