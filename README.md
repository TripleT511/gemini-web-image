# Bộ skill Model Router + tạo ảnh Gemini cho Claude Code

| Skill | Làm gì |
|---|---|
| `model-router` | **Skill chung cho mọi việc nhiều bước** (code, sửa lỗi, review, refactor, dựng giao diện, seed dữ liệu…): Claude chia việc và giao từng phần cho model rẻ nhất đủ sức (haiku/sonnet/opus) để tiết kiệm quota. Việc ảnh thì giao cho Gemini. Chỉ là hướng dẫn, không có script. |
| `gemini-web-image` | Claude viết prompt, script mở Gemini web (tài khoản Google của bạn) tạo ảnh và lưu thẳng vào dự án. Tự **xoá logo ngôi sao Gemini**, tự **sinh bản resize** (SkillDo CMS), có công cụ **ghép dải banner dẹt**. Claude chỉ tốn token cho prompt + một dòng kết quả. |

**Vì sao đóng gói chung:** `model-router` dùng độc lập cho mọi loại việc, không riêng gì ảnh. Nhưng `gemini-web-image` chỉ tối ưu hết khi có `model-router` đi kèm: router là chỗ quy định "ảnh → Gemini, không vẽ SVG, không lái trình duyệt, không giao subagent", và khi dựng một trang có ảnh thì router chia phần code cho sonnet/haiku còn phần ảnh cho Gemini. Thiếu router thì Claude vẫn tạo được ảnh nhưng dễ dùng model đắt cho cả việc, hoặc tự vẽ SVG thay ảnh thật. Đã có `model-router` (vd trên tài khoản claude.ai) thì chỉ cần cài `gemini-web-image`.

Kèm theo: `CLAUDE-RULES.md` — các quy tắc mẫu để chép vào `CLAUDE.md` của dự án hoặc của riêng bạn.

```
claude-image-skills/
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

Làm theo **[SETUP-GEMINI.md](SETUP-GEMINI.md)** để kiểm tra máy, clone hoặc tải ZIP từ GitHub, chép skill vào dự án, cài thư viện và đăng nhập Gemini. Hướng dẫn có lệnh cho Windows, macOS và Linux.

> **claude.ai (web)**: chỉ `model-router` tải lên được (nén thư mục `model-router/` thành zip, xoá bản cũ cùng tên rồi tải lên). `gemini-web-image` cần chạy script trên máy nên chỉ dùng trong Claude Code.

---

## 2. Cách dùng

Bình thường **không cần nhắc Claude** dùng Gemini: skill tự kích hoạt khi việc đang làm cần ảnh (banner, hero, thumbnail…). Chỉ cần nói ảnh để làm gì, muốn phong cách gì; chưa ưng thì bảo "tạo lại ảnh X, sáng hơn".

Lệnh (để tự chạy hoặc để biết Claude đang làm gì):

| Lệnh | Tác dụng |
|---|---|
| `gemini-image.mjs gen "<prompt>" <ảnh.png>` | Tạo ảnh → xoá logo → đổi sang WebP ≤ 2000px → lưu → (SkillDo) sinh bản resize. Đường dẫn cuối in ở dòng `SAVED:` (đuôi `.webp`) |
| `php optimize-image.php <ảnh> [--max=2000]` | Đổi một ảnh có sẵn sang WebP, thu nhỏ cạnh dài về 2000px, xoá file gốc |
| `... gen ... --keep-watermark` | Giữ logo Gemini |
| `... gen ... --headed --keep-open` | Hiện trình duyệt, không đóng — để xem lỗi |
| `... gen ... --timeout 300` | Chờ lâu hơn (mặc định 180 giây) |
| `gemini-image.mjs clean <ảnh>` | Chỉ xoá logo cho ảnh có sẵn (+ resize SkillDo) |
| `php -d xdebug.mode=off make-band.php <vào> <ra.webp> [rộng] [cao] [right\|left]` | Ghép thành dải ngang dẹt theo khung (mặc định 2000×333, chủ thể bên phải; ra WebP, cạnh dài ≤ 2000px) |

### Xoá watermark

- Xoá **logo ngôi sao hiện trên ảnh** bằng phép tính ngược (reverse alpha blending), không dùng AI vẽ lại nên không làm biến dạng ảnh.
- Không nhận ra logo (độ khớp < 0.5) thì **giữ nguyên ảnh** — không bao giờ làm hỏng ảnh không có logo.
- Watermark ẩn **SynthID** của Google vẫn còn trong dữ liệu ảnh (mắt thường không thấy) — không xoá được và không nên cố xoá.
- Google đổi kiểu logo → script báo `WATERMARK: không thấy logo` và giữ nguyên ảnh. Khi đó lấy bản `main.js` mới từ repo gốc (ghi trong đầu `watermark-core.js`).

### WebP + giới hạn 2000px

Ảnh Gemini trả về là PNG rất nặng (ảnh 21:9 ~3168×1344, 7–8MB). Sau khi xoá logo, script gọi `optimize-image.php` đổi sang `.webp` (chất lượng 85), thu nhỏ cạnh dài về tối đa 2000px và xoá file PNG (dòng `WEBP:`). Thường còn 100–200KB/ảnh. Cần **PHP có GD hỗ trợ WebP**; thiếu thì script in `CẢNH BÁO` và giữ ảnh gốc. Tuỳ chọn: `--max 1600` (đổi giới hạn), `--no-webp` (giữ định dạng gốc).

### Resize ảnh (SkillDo CMS)

Upload ảnh qua admin thì CMS tự sinh bản `thumbnail/medium/large`. Ảnh script ghi thẳng vào `storage/uploads/source/` thì **không** — thiếu các bản đó là ảnh 404 ("IMAGE NOT AVAILABLE").
Script tự lo: lưu vào `storage/uploads/source/...` và dự án có `.claude/skills/page-builder/scripts/media-variants.php` thì tự chạy, in dòng `VARIANTS:`. Ghi đè ảnh cũ thì tự thêm `--force`. Dự án không phải SkillDo: bước này tự bỏ qua.

Tự chạy tay khi cần:
```bash
php -d xdebug.mode=off .claude/skills/page-builder/scripts/media-variants.php demo [--force]
```

### Bố cục ảnh tuỳ theo khung

Không có bố cục cố định: Claude đo khung chứa ảnh (desktop + mobile), xem chữ/nút nào phủ lên và nằm ở đâu, rồi đặt chủ thể vào vùng trống, chọn tỉ lệ theo khung và quyết định ảnh có chữ hay không (khung đã có tiêu đề HTML thì ảnh không chữ). Chi tiết trong `SKILL.md` mục "Đọc khung trước khi viết prompt".

Khung dẹt hơn 21:9 (dải 5:1 trở lên): Gemini không vẽ thẳng được tỉ lệ đó, `cover` sẽ cắt mất phần lớn chiều cao. Cách làm: prompt dồn chủ thể về bên không có chữ → `make-band.php <vào> <ra> <rộng> <cao> <right|left>` theo khung thật (giữ trọn chủ thể, phía kia trong suốt mờ dần) → resize nếu cần → xem trang ở desktop + mobile.

---

## 3. Mỗi dev một bộ quy tắc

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
