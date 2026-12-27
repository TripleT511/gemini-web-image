---
name: gemini-web-image
description: LUÔN dùng skill này mỗi khi công việc cần một ảnh bitmap (ảnh hero, banner, thumbnail, background, ảnh minh họa, ảnh sản phẩm, ảnh cho bài viết/section/slide), kể cả khi người dùng không nhắc đến ảnh nhưng trang/thiết kế đang làm cần ảnh thay cho placeholder. Claude viết prompt, chạy script để Gemini web tạo ảnh và lưu thẳng vào dự án. Không tự vẽ bằng SVG/HTML.
---

# Gemini Web Image

Gemini vẽ, Claude chỉ viết prompt + chạy **một lệnh**. Mục tiêu: tốn ít token nhất.

Script: `<SKILL_DIR>/scripts/gemini-image.mjs` (SKILL_DIR là thư mục chứa file này: `.claude/skills/gemini-web-image` trong dự án hoặc `~/.claude/skills/gemini-web-image`).

## Đi cùng skill `model-router`

`model-router` là skill chung để chia mọi việc nhiều bước theo model (haiku/sonnet/opus); trong đó ảnh bitmap được giao cho Gemini qua skill này. Khi task vừa có code vừa có ảnh: chia phần code theo `model-router`, phần ảnh chạy script này ngay trong session chính (một lệnh, không cần subagent). Chưa cài `model-router` thì vẫn làm theo file này bình thường.

## Khi nào dùng (tự động)

- Người dùng yêu cầu ảnh.
- Đang làm trang/section/component cần ảnh thật (hero, card bài viết, banner, about, testimonial background…) → tạo luôn, không dùng ảnh placeholder/stock link, không hỏi lại.
- Không dùng cho: icon, logo đơn giản (dùng SVG/icon font có sẵn của dự án), ảnh người dùng đã cung cấp.

## Cách làm

1. Xác định chỗ lưu theo cấu trúc dự án (thư mục ảnh của theme, ví dụ `images/`, `assets/img/`, `public/images/`), tên file ngắn gọn có nghĩa. Đuôi truyền vào không quan trọng: ảnh luôn được đổi sang `.webp` (xem bước 4).
2. Viết prompt tiếng Anh, 1–3 câu, bắt đầu `Generate an image:`; gồm chủ thể, bối cảnh, phong cách, màu (khớp màu thương hiệu/theme nếu biết), tỉ lệ khung hình (ví dụ `wide 16:9`). Chữ trên ảnh: chỉ khi cần, giữ nguyên ngôn ngữ, trong ngoặc kép.
3. Chạy (nhiều ảnh thì chạy **tuần tự** từng lệnh, không song song):
   ```bash
   node "<SKILL_DIR>/scripts/gemini-image.mjs" gen "<prompt>" "<đường-dẫn-ảnh>"
   ```
4. Thấy `SAVED:` → chèn ảnh vào code (kèm `alt` ngắn) và làm tiếp việc khác. **Dùng đúng đường dẫn in ở dòng `SAVED:`** (đuôi `.webp`), không dùng đường dẫn đã truyền vào.
   - **Ảnh luôn là WebP, cạnh dài tối đa 2000px**: sau khi xoá watermark, script gọi `scripts/optimize-image.php` (PHP + GD) đổi ảnh sang `.webp` (chất lượng 85), thu nhỏ nếu cạnh dài > 2000px, xoá file gốc (dòng `WEBP:`). Đổi giới hạn: `--max 1600`. Giữ nguyên định dạng gốc (hiếm khi cần): `--no-webp`. Thiếu PHP/GD thì script in `CẢNH BÁO` và giữ ảnh gốc → báo người dùng. Ảnh có sẵn: `php "<SKILL_DIR>/scripts/optimize-image.php" <ảnh> [--max=2000]`.
   - Script tự xoá logo ngôi sao Gemini ở góc ảnh (dòng `WATERMARK:`; không nhận ra logo thì giữ nguyên ảnh). Giữ logo thì thêm `--keep-watermark`. Ảnh tạo từ trước: `node "<SKILL_DIR>/scripts/gemini-image.mjs" clean <ảnh>`.
   - SkillDo CMS: lưu vào `storage/uploads/source/...` thì script tự chạy `media-variants.php` (skill page-builder) sinh bản thumbnail/medium/large (dòng `VARIANTS:`). Không thấy dòng đó thì tự chạy lệnh resize của dự án. Dự án khác: bỏ qua.
   - **Không** mở ảnh ra xem (không Read ảnh), **không** tự tạo lại — người dùng sẽ tự xem và yêu cầu nếu cần.
5. Báo cáo gọn: mỗi ảnh một dòng `đường dẫn — prompt`, để người dùng biết mà yêu cầu sửa.


## Đọc khung trước khi viết prompt

Ảnh nào cũng phụ thuộc chỗ nó nằm — không có bố cục cố định. Trước khi viết prompt:
1. **Đo khung thật** (bề rộng × cao ở desktop và mobile, `object-fit`/`object-position`); đọc ghi chú kích thước trong form/element nếu có.
2. **Xem chữ/nút nào phủ lên ảnh và nằm ở đâu** (trái, giữa, dưới…). Chủ thể đặt vào vùng còn trống; vùng có chữ để nền trơn/tối cho dễ đọc. Không có gì phủ lên thì bố cục tự do.
3. **Chữ trong ảnh**: khung đã có tiêu đề HTML phủ lên thì ảnh không chứa chữ (tránh đè nhau, khó sửa). Ảnh đứng riêng (banner quảng cáo, poster) thì có thể có chữ ngắn trong ngoặc kép.
4. **Tỉ lệ ảnh theo khung**, ghi trong prompt (`square 1:1`, `portrait 4:5`, `wide 16:9`, `ultra-wide 21:9`…). Khung đổi tỉ lệ nhiều giữa desktop/mobile thì để chủ thể gọn ở giữa vùng trống, hoặc tạo thêm ảnh mobile nếu element có ô riêng.

### Khung dẹt hơn 21:9 (dải 5:1 trở lên)

Gemini chỉ ra khoảng 1:1 → 21:9; khung dẹt hơn mà `cover` thì mất phần lớn chiều cao, chủ thể bị cụt.
- Prompt: chủ thể dồn về **một bên** (bên không có chữ của khung), phần còn lại nền trơn, nội dung chính trong dải ngang giữa ảnh.
- Ghép: `php -d xdebug.mode=off "<SKILL_DIR>/scripts/make-band.php" <ảnh-gemini.webp> <ảnh-dải.webp> [rộng] [cao] [right|left]` — rộng × cao lấy theo khung thật (mặc định 2000×333, phải; cạnh dài bị chặn ở 2000px). Ảnh vào png/jpg/webp, ảnh ra luôn `.webp` (nền trong suốt). Giữ trọn chủ thể, phía kia trong suốt + mờ dần.
- Rồi chạy lại bước resize nếu dự án cần, xem trang ở desktop + mobile (kiểm bố cục, không phải chấm ảnh).

## Khi người dùng bảo tạo lại / sửa ảnh

Dùng lại prompt cũ, chỉnh đúng điểm người dùng nêu, ghi đè cùng đường dẫn (hoặc thêm hậu tố `-v2` nếu người dùng muốn giữ bản cũ). Chỉ Read ảnh nếu người dùng nhờ xem.

## Lỗi

- Mã 3 / "chưa đăng nhập" → nhờ người dùng chạy `node "<SKILL_DIR>/scripts/gemini-image.mjs" login`. Không bao giờ tự nhập mật khẩu.
- "thiếu thư viện playwright" → nhờ người dùng chạy `npm install` trong SKILL_DIR.
- "Gemini trả lời: …" không có ảnh → hết lượt/bị từ chối thì báo nguyên văn; hiểu nhầm thì làm rõ prompt, thử lại 1 lần.
- Lỗi khác lặp lại → có thể giao diện Gemini đã đổi: báo người dùng, đề nghị chạy với `--headed --keep-open` để xem. Không tự lái trình duyệt bằng MCP trừ khi người dùng đồng ý sửa script.
- Lỗi thì để chỗ ảnh lại bằng placeholder, ghi chú TODO, làm tiếp phần việc khác.
