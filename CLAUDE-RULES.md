# Quy tắc mẫu để chép vào CLAUDE.md

Chép khối cần dùng vào `CLAUDE.md` (cả team), `CLAUDE.local.md` (riêng bạn trong dự án) hoặc `~/.claude/CLAUDE.md` (riêng bạn, mọi dự án). Sửa đường dẫn và số rule cho khớp dự án. Xem README mục 3 để biết nên đặt quy tắc nào ở đâu.

---

## Khối 1 — Ảnh (dùng cho mọi dự án)

```markdown
## Ảnh
- ⛔ Khi cần ảnh (hero, banner, thumbnail, ảnh minh họa…), luôn dùng skill gemini-web-image để tạo ảnh thật, không dùng placeholder. Không cần người dùng nhắc.
- Tạo xong không tự mở ảnh ra chấm, không tự tạo lại; chỉ báo mỗi ảnh một dòng `đường dẫn — prompt`. (Được xem trang trên trình duyệt để kiểm bố cục/khung cắt.)
- Lưu ảnh vào: `<THƯ MỤC ẢNH CỦA DỰ ÁN>` — tên file ngắn, có nghĩa.
- Bố cục, tỉ lệ, có chữ hay không là **tuỳ khung chứa ảnh**, không cố định: trước khi viết prompt phải đo khung thật (desktop + mobile) và xem chữ/nút nào phủ lên, nằm ở đâu → chủ thể đặt vào vùng trống, tỉ lệ ghi trong prompt theo khung (xem SKILL.md mục "Đọc khung trước khi viết prompt"). Không tự cắt ảnh; khung hiển thị lo bằng aspect-ratio/object-fit.
- Khung dẹt hơn 21:9 (dải 5:1 trở lên): Gemini không vẽ thẳng được → prompt dồn chủ thể về bên không có chữ, rồi ghép bằng `make-band.php` với kích thước + bên (`right|left`) theo khung thật. Xem trang ở desktop + mobile sau khi gắn.
- Script tự xoá logo ngôi sao Gemini (dòng `WATERMARK:`). Muốn giữ thì thêm `--keep-watermark`.
- Chạy từ thư mục gốc dự án nếu dùng `gemini-image.config.json` để tạo các bản resize. Lấy đường dẫn từng bản từ các dòng `VARIANTS:`.
- Ngoại lệ placeholder: script Gemini lỗi thì để placeholder + TODO rồi làm tiếp, báo người dùng.
- Không dùng Gemini cho logo, icon (dùng SVG/icon font có sẵn) và ảnh người dùng đã cung cấp.
```

## Khối 2 — Ảnh trong dự án dùng Page Builder

```markdown
- Lưu thẳng vào `storage/uploads/source/demo/` (tách dự án thì `demo/<tên>/`), không qua thư mục trung gian, không đặt trong theme. Field ảnh ghi dạng ngắn, dùng đúng đường dẫn ở dòng `SAVED:` (đuôi `.webp`), vd `demo/hero.webp`.
- ⛔ Ảnh raster trong `uploads/source` luôn là `.webp`, cạnh dài tối đa 2000px (svg giữ nguyên). Script Gemini và `make-band.php` tự làm (dòng `WEBP:`). Ảnh có sẵn/chép tay: `php -d xdebug.mode=off .claude/skills/gemini-web-image/scripts/optimize-image.php <ảnh>` rồi sửa đường dẫn trong field ảnh sang `.webp`.
- ⛔ Resize: upload qua admin thì CMS tự sinh thumbnail/medium/large, còn ảnh ghi thẳng vào `uploads/source` thì không → thiếu là `Image::large()` 404 ("IMAGE NOT AVAILABLE"). Nếu chưa có `gemini-image.config.json`, script Gemini tự chạy `media-variants.php` khi lưu vào `uploads/source` (in dòng `VARIANTS:`). Với ảnh tạo hoặc sửa bằng cách khác (vd `make-band.php`), chạy:
  `php -d xdebug.mode=off .claude/skills/page-builder/scripts/media-variants.php demo` (ghi đè ảnh cùng tên thì thêm `--force`).
- ⛔ Gắn ảnh vào Page Builder: `section:get` bản live mới nhất ngay trước `section:set`, chỉ vá đúng key ảnh (img/image/bannerImage/alt), so diff trước khi publish — người dùng có thể đang sửa tay song song.
- Sau khi gắn: tải trang kiểm ảnh mới có trong HTML; khung đặc biệt (dẹt, slider) thì xem bằng Playwright ở desktop + mobile.
- Dọn ảnh demo: `rm -rf storage/uploads/{source,thumbnail,medium,large}/demo`.
```

## Khối 3 — Model Router (chia việc theo model, áp dụng cho mọi loại việc — không riêng ảnh)

```markdown
- Subagent chọn model rẻ nhất mà vẫn đủ sức cho việc. Việc nhiều bước (dựng nhiều trang/section, tạo/sửa nhiều file, quét nhiều file, seed dữ liệu…) thì dùng skill `model-router` để chia phần:
  - haiku: việc cơ học (grep, đọc/tóm tắt, chạy script kiểm tra, curl kiểm trang).
  - sonnet: code theo spec rõ / theo mẫu có sẵn.
  - opus: chỉ cho thiết kế hoặc lỗi chưa rõ nguyên nhân.
- Ảnh luôn qua `gemini-web-image`, không cần subagent.
- Việc 1–2 lệnh hoặc gắn chặt với ngữ cảnh đang trao đổi thì tự làm, không giao.
- ⛔ Thao tác ghi đè dữ liệu dùng chung (publish Page Builder, ghi DB…) luôn do session chính làm.
```

## Khối 4 — Sở thích cá nhân (ví dụ, đặt ở `CLAUDE.local.md` hoặc `~/.claude/CLAUDE.md`)

Mỗi dev tự chọn — đây chỉ là ví dụ, xoá/sửa tuỳ ý:

```markdown
## Ảnh (sở thích của tôi)
- Phong cách mặc định: ảnh chụp thật, ánh sáng tự nhiên, tông ấm; tránh kiểu 3D/hoạt hình trừ khi tôi yêu cầu.
- Sau khi tạo ảnh cho một khung đặc biệt thì tự xem trang trên trình duyệt và báo nếu bị cắt.
- Muốn giữ watermark Gemini: luôn thêm `--keep-watermark`.
- Session chính dùng sonnet; chỉ đề nghị chuyển opus khi gặp lỗi khó.
```

---

### Ghi nhớ khi gộp vào CLAUDE.md có sẵn

- Không trùng lặp: dự án đã có quy tắc "chọn model cho subagent" thì **mở rộng** quy tắc đó bằng khối 3 thay vì thêm quy tắc mới.
- Quy tắc nào đặt trong mục riêng có tiêu đề (vd `N. ⛔ Ảnh`) và đánh số để dễ trích dẫn ("theo rule 59").
- Quy tắc cá nhân **không** đặt vào `CLAUDE.md` của repo — người khác sẽ bị áp theo.
