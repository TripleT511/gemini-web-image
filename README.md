# Gemini Web Image

Skill tạo ảnh qua Gemini web cho **Codex** và **Claude Code** chạy trên máy. Agent viết prompt rồi gọi script để tạo ảnh bằng tài khoản Google của bạn và lưu vào dự án. Script có thể xoá logo ngôi sao, đổi sang WebP, tạo bản resize theo cấu hình và ghép dải banner.

| Skill | Làm gì |
|---|---|
| `gemini-web-image` | Skill chính. Cài riêng cho Codex, Claude Code hoặc agent hỗ trợ `SKILL.md` và chạy được lệnh trên máy. |
| `model-router` | Skill tùy chọn dành cho Claude Code. Chia việc nhiều bước và giao từng phần cho Haiku, Sonnet hoặc Opus. |

Kèm theo: `CLAUDE-RULES.md` — các quy tắc mẫu để chép vào `CLAUDE.md` của dự án hoặc của riêng bạn.

```
gemini-web-image/
├── README.md                 ← file này (giới thiệu, cách dùng, quy tắc theo dev)
├── SETUP-GEMINI.md           ← cài đặt + đăng nhập Gemini từng bước, kèm lệnh chép dán
├── CLAUDE-RULES.md           ← quy tắc mẫu cho CLAUDE.md
├── .gitignore                ← bỏ qua thư viện cài local và profile đăng nhập
└── skills/
    ├── gemini-web-image/
    │   ├── SKILL.md
    │   ├── LICENSE.watermark-core
    │   ├── package.json, package-lock.json
    │   └── scripts/
    │       ├── gemini-image.mjs   ← lệnh chính: login / gen / clean
    │       ├── watermark-core.js  ← thuật toán xoá logo (MIT, nguồn ghi trong file)
    │       ├── optimize-image.php ← đổi ảnh sang WebP, cạnh dài ≤ 2000px (PHP + GD)
    │       └── make-band.php      ← ghép ảnh thành dải ngang dẹt (ra WebP)
    └── model-router/
        └── SKILL.md
```

Lõi xử lý watermark lấy từ [Gemini Watermark Remover](https://github.com/ishara-madu/gemini-watermark-remover) của Ishara Madushanka và được phân phối theo [giấy phép MIT đi kèm](skills/gemini-web-image/LICENSE.watermark-core).

---

## 1. Cài đặt và đăng nhập

Với Codex, chép thư mục `skills/gemini-web-image` vào `.agents/skills/` của dự án. Với Claude Code, chép vào `.claude/skills/`. Sau đó cài thư viện và đăng nhập Gemini trên máy chạy script. Xem lệnh dành cho Windows, macOS và Linux trong [SETUP-GEMINI.md](SETUP-GEMINI.md).

---

## 2. Cách dùng

Trong dự án đã cài skill, mô tả ảnh cần tạo, mục đích và phong cách mong muốn. Trong Codex, có thể gọi trực tiếp bằng `$gemini-web-image`.

Các lệnh có thể chạy trực tiếp từ terminal.

| Lệnh | Tác dụng |
|---|---|
| `gemini-image.mjs gen "<prompt>" <ảnh.png>` | Tạo ảnh, xoá logo, đổi sang WebP ≤ 2000px và tạo các bản resize đã cấu hình. Đường dẫn ảnh chính in ở dòng `SAVED:` |
| `php optimize-image.php <ảnh> [--max=2000]` | Đổi một ảnh có sẵn sang WebP, thu nhỏ cạnh dài về 2000px, xoá file gốc |
| `... gen ... --keep-watermark` | Giữ logo Gemini |
| `... gen ... --headed --keep-open` | Hiện trình duyệt, không đóng — để xem lỗi |
| `... gen ... --timeout 300` | Chờ lâu hơn (mặc định 180 giây) |
| `gemini-image.mjs clean <ảnh>` | Xoá logo, đổi sang WebP và tạo các bản resize cho ảnh có sẵn |
| `php -d xdebug.mode=off make-band.php <vào> <ra.webp> [rộng] [cao] [right\|left]` | Ghép thành dải ngang dẹt theo khung (mặc định 2000×333, chủ thể bên phải; ra WebP, cạnh dài ≤ 2000px) |

### Xoá watermark

- Xoá **logo ngôi sao hiện trên ảnh** bằng phép tính ngược (reverse alpha blending), không dùng AI vẽ lại nên không làm biến dạng ảnh.
- Không nhận ra logo (độ khớp < 0.5) thì **giữ nguyên ảnh** — không bao giờ làm hỏng ảnh không có logo.
- Watermark ẩn **SynthID** của Google vẫn còn trong dữ liệu ảnh (mắt thường không thấy) — không xoá được và không nên cố xoá.
- Google đổi kiểu logo → script báo `WATERMARK: không thấy logo` và giữ nguyên ảnh. Khi đó lấy bản `main.js` mới từ repo gốc (ghi trong đầu `watermark-core.js`).

### WebP + giới hạn 2000px

Ảnh Gemini trả về là PNG rất nặng (ảnh 21:9 ~3168×1344, 7–8MB). Sau khi xoá logo, script gọi `optimize-image.php` đổi sang `.webp` (chất lượng 85), thu nhỏ cạnh dài về tối đa 2000px và xoá file PNG (dòng `WEBP:`). Thường còn 100–200KB/ảnh. Cần **PHP có GD hỗ trợ WebP**; thiếu thì script in `CẢNH BÁO` và giữ ảnh gốc. Tuỳ chọn: `--max 1600` (đổi giới hạn), `--no-webp` (giữ định dạng gốc).

### Cấu hình các bản resize

Đặt `gemini-image.config.json` ở thư mục gốc của dự án và khai báo tên, giới hạn cạnh dài cho từng bản. Ví dụ ảnh `hero.webp` có thể tạo thêm `hero-thumb.webp`, `hero-medium.webp` và `hero-large.webp` trong cùng thư mục. Xem [mẫu cấu hình và cách chạy](SETUP-GEMINI.md#cấu-hình-các-bản-resize).

### Bố cục ảnh tuỳ theo khung

Agent đo khung chứa ảnh trên desktop và mobile, xem chữ hoặc nút nào phủ lên ảnh, rồi đặt chủ thể vào vùng trống và chọn tỉ lệ theo khung. Chi tiết trong `SKILL.md` mục "Đọc khung trước khi viết prompt".

Khung dẹt hơn 21:9 (dải 5:1 trở lên): Gemini không vẽ thẳng được tỉ lệ đó, `cover` sẽ cắt mất phần lớn chiều cao. Cách làm: prompt dồn chủ thể về bên không có chữ → `make-band.php <vào> <ra> <rộng> <cao> <right|left>` theo khung thật (giữ trọn chủ thể, phía kia trong suốt mờ dần) → resize nếu cần → xem trang ở desktop + mobile.

---

## 3. Quy tắc dự án

Với Codex, đặt quy tắc riêng của dự án trong `AGENTS.md`. Danh sách kích thước ảnh vẫn được khai báo trong `gemini-image.config.json`.

Claude Code đọc nhiều file `CLAUDE.md`, ghép lại theo thứ tự (file sau bổ sung/ghi đè file trước):

| File | Phạm vi | Commit? |
|---|---|---|
| `~/.claude/CLAUDE.md` | Mọi dự án của riêng bạn | Không (nằm ngoài repo) |
| `<dự án>/CLAUDE.md` | Cả team trong dự án | Có |
| `<dự án>/CLAUDE.local.md` | Riêng bạn trong dự án này | Không (thêm vào `.gitignore`) |

Gợi ý chia:
- **Quy tắc chung của team** (chỗ lưu ảnh, resize, thương hiệu, không placeholder) → `CLAUDE.md` của dự án.
- **Sở thích cá nhân** (phong cách ảnh hay dùng, model mặc định, có muốn Claude tự xem ảnh hay không, giữ watermark…) → `CLAUDE.local.md` hoặc `~/.claude/CLAUDE.md`.

Mẫu sẵn trong `CLAUDE-RULES.md` — chép phần cần, sửa đường dẫn/số rule cho khớp dự án.

---

## 4. Lỗi thường gặp

Bảng lỗi + cách xử lý ở cuối [SETUP-GEMINI.md](SETUP-GEMINI.md#gặp-lỗi).

---

## 5. Lưu ý khi dùng

- Nhiều ảnh thì chạy **lần lượt**, không song song (dùng chung một profile).
- Ảnh do AI tạo: kiểm chữ tiếng Việt trên ảnh (hay sai dấu), không đưa logo/thương hiệu của bên khác khi chưa được phép.
- Tuân thủ điều khoản dùng Gemini của Google cho tài khoản bạn dùng.
