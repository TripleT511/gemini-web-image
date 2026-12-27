# Cài đặt Gemini Web Image

Hướng dẫn dành cho Codex và Claude Code chạy trên máy, với lệnh cho Windows (PowerShell), macOS và Linux (Bash).

| Agent | Cài cho một dự án | Cài cho mọi dự án của bạn |
|---|---|---|
| Codex | `<DỰ ÁN>/.agents/skills/` | `~/.agents/skills/` |
| Claude Code | `<DỰ ÁN>/.claude/skills/` | `~/.claude/skills/` |

Với agent khác có hỗ trợ `SKILL.md`, chép cả thư mục skill vào vị trí agent đó đọc skill. Máy chạy agent cần gọi được Node.js và trình duyệt đã đăng nhập Gemini. PHP có GD hỗ trợ WebP dùng cho các bước xử lý ảnh.

---

## Bước 1 — Kiểm tra máy

**Windows**
```powershell
node -v                     # cần v20 trở lên
php -v                      # cần để đổi ảnh sang WebP, tạo bản resize và ghép dải
php -m | Select-String gd   # phải ra "gd"
php -r "var_dump(function_exists('imagewebp'));"   # phải ra bool(true)
Test-Path "C:\Program Files\Google\Chrome\Application\chrome.exe"   # True = có Chrome
```

**macOS / Linux**
```bash
node -v                     # cần v20 trở lên
php -v
php -m | grep -i gd
php -r "var_dump(function_exists('imagewebp'));"   # phải ra bool(true)
ls "/Applications/Google Chrome.app" 2>/dev/null || which google-chrome   # có Chrome?
```

Nếu thiếu Node, tải bản LTS tại https://nodejs.org. Nếu thiếu Chrome, cài Chrome hoặc làm bước 4b.

---

## Bước 2 — Lấy mã nguồn từ GitHub

**Clone bằng Git** (PowerShell, macOS hoặc Linux).

```bash
git clone "https://github.com/TripleT511/gemini-web-image.git"
cd gemini-web-image
```

**Tải ZIP** bằng nút **Code → Download ZIP** trên GitHub. Giải nén rồi mở terminal tại thư mục chứa `README.md` và `skills/`.

---

## Bước 3 — Chép skill

Chạy các lệnh dưới đây từ thư mục vừa clone hoặc giải nén. Đổi `$P` thành thư mục gốc dự án và chọn dòng `$SkillRoot` tương ứng với agent. Nếu cài cho mọi dự án, dùng thư mục cá nhân trong bảng ở đầu hướng dẫn cho `$SkillRoot` (PowerShell dùng `$env:USERPROFILE` thay cho `~`).

**Windows**
```powershell
$P = "D:\duong\dan\du-an"          # <DỰ ÁN>
$SkillRoot = Join-Path $P ".agents\skills"    # Codex
# $SkillRoot = Join-Path $P ".claude\skills"  # Claude Code
New-Item -ItemType Directory -Force $SkillRoot | Out-Null
Copy-Item -Recurse -Force .\skills\gemini-web-image -Destination $SkillRoot
$S = Join-Path $SkillRoot "gemini-web-image\scripts"
```

**macOS / Linux**
```bash
P=~/duong/dan/du-an                # <DỰ ÁN>
SkillRoot="$P/.agents/skills"      # Codex
# SkillRoot="$P/.claude/skills"    # Claude Code
mkdir -p "$SkillRoot"
cp -r skills/gemini-web-image "$SkillRoot/"
S="$SkillRoot/gemini-web-image/scripts"
```

Nếu muốn dùng `model-router` trong Claude Code, chép thêm thư mục `skills/model-router` vào thư mục skill của Claude Code.

Nếu commit skill vào repo dự án, thêm `node_modules/` vào `.gitignore` để bỏ qua các thư viện cài trên máy.

---

## Bước 4 — Cài thư viện

**Windows**
```powershell
cd "$SkillRoot\gemini-web-image"
npm install
```

**macOS / Linux**
```bash
cd "$SkillRoot/gemini-web-image"
npm install
```

### 4b — Chỉ khi máy KHÔNG có Google Chrome
```bash
npx playwright install chromium
```

---

## Bước 5 — Đăng nhập Gemini

Vẫn đứng trong thư mục `gemini-web-image` của bước 4.

### Cách 1 (thử trước)

```bash
node scripts/gemini-image.mjs login
```

1. Cửa sổ Chrome mở trang Gemini.
2. Đăng nhập tài khoản Google (cả xác minh 2 bước nếu có).
3. Đợi tới khi thấy **ô chat của Gemini**.
4. **Đóng cửa sổ.** Terminal in: `Đã lưu phiên đăng nhập vào: ...\.gemini-playwright-profile`.

Xong → sang bước 6. Google báo *"This browser or app may not be secure"* / không cho đăng nhập → làm Cách 2.

### Cách 2 — Google chặn đăng nhập: dùng Chrome thật qua cổng debug

**2.1 Mở Chrome với cổng debug** (một profile riêng, không đụng Chrome hằng ngày)

Windows
```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --remote-debugging-port=9222 --user-data-dir="$env:USERPROFILE\.gemini-chrome-cdp"
```
macOS
```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --remote-debugging-port=9222 --user-data-dir="$HOME/.gemini-chrome-cdp" &
```
Linux
```bash
google-chrome --remote-debugging-port=9222 --user-data-dir="$HOME/.gemini-chrome-cdp" &
```

**2.2** Trong cửa sổ Chrome vừa mở: vào https://gemini.google.com → đăng nhập → thấy ô chat. **Để nguyên cửa sổ, không đóng.**

**2.3 Kiểm tra cổng debug đang chạy**
```bash
curl -s http://localhost:9222/json/version
```
Ra một đoạn JSON có `"Browser": "Chrome/..."` là được.

**2.4 Đặt biến môi trường trước khi chạy script hoặc mở Codex CLI từ cùng terminal.**
```powershell
$env:GEMINI_CDP = "http://localhost:9222"      # Windows
```
```bash
export GEMINI_CDP=http://localhost:9222        # macOS / Linux
```

Nếu dùng Claude Code, có thể đặt biến này trong mục `env` của `<DỰ ÁN>/.claude/settings.local.json`.

> Cách 2: mỗi lần khởi động lại máy phải chạy lại lệnh 2.1 (đăng nhập vẫn còn, không cần làm lại 2.2). Script không đóng Chrome của bạn sau khi tạo ảnh.

---

## Bước 6 — Tạo thử một ảnh

Dùng các biến `$P` và `$S` đã khai báo ở bước 3. Lệnh chạy từ thư mục gốc dự án để nhận cả cấu hình resize nếu có.

```bash
cd "$P"
node "$S/gemini-image.mjs" gen "Generate an image: a red apple on a white table, wide 16:9." test-apple.png
```

Kết quả đúng (mất 30–90 giây):
```
WATERMARK: đã xoá logo (Classic Corner (Adaptive) (96px), score 1.00)
WEBP: ...\test-apple.webp (2000x1125, 120 KB)
SAVED: ...\test-apple.webp (download)
```
Mở `test-apple.webp` để kiểm tra ảnh và góc chứa logo Gemini.

Thử công cụ ghép dải (tuỳ chọn, cần PHP + GD):
```bash
php -d xdebug.mode=off "$S/make-band.php" test-apple.webp band-test.webp 2000 333 right
```

Sau khi kiểm tra xong, có thể xoá các ảnh thử.

---

## Bước 7 — Dùng skill trong agent

**Codex:** mở dự án trong Codex, rồi thử gọi skill bằng tên.

```text
$gemini-web-image Tạo ảnh banner 16:9 về dụng cụ điện cầm tay, lưu vào test-banner.png.
```

**Claude Code:** mở dự án và gọi `/gemini-web-image` với yêu cầu tương tự. Có thể lưu quyền chạy lệnh trong `<DỰ ÁN>/.claude/settings.json` (cả nhóm) hoặc `<DỰ ÁN>/.claude/settings.local.json` (riêng bạn). Đã có file thì gộp các mục vào mảng `allow`.

```json
{
  "permissions": {
    "allow": [
      "Bash(node .claude/skills/gemini-web-image/scripts/gemini-image.mjs:*)",
      "Bash(php -d xdebug.mode=off .claude/skills/gemini-web-image/scripts/make-band.php:*)",
      "Bash(php -d xdebug.mode=off .claude/skills/gemini-web-image/scripts/optimize-image.php:*)"
    ]
  }
}
```
Cài skill ở thư mục cá nhân thì sửa các đường dẫn cho khớp. Nếu agent chưa thấy skill mới, mở lại dự án hoặc khởi động lại agent.

---

## Cấu hình các bản resize

Tạo file `gemini-image.config.json` ở thư mục gốc của **dự án sử dụng skill**. Bạn có thể commit file này để cả nhóm dùng chung kích thước.

```json
{
  "variants": [
    { "name": "thumb", "max": 480 },
    { "name": "medium", "max": 960 },
    { "name": "large", "max": 1440 }
  ]
}
```

- `name` là hậu tố dùng trong tên file. Mỗi tên phải khác nhau, dùng chữ thường không dấu, số và dấu gạch ngang giữa các cụm.
- `max` là giới hạn cạnh dài tính bằng pixel. Ảnh giữ tỉ lệ và chỉ thu nhỏ khi vượt giới hạn.
- Các bản resize là WebP, lưu cạnh ảnh chính. Ví dụ `public/images/hero.webp` sinh thêm `hero-thumb.webp`, `hero-medium.webp` và `hero-large.webp`. Khi đường dẫn ảnh chính trùng với lần chạy trước, các bản resize tương ứng được cập nhật. Cờ `--no-webp` giữ định dạng ảnh chính.

Chạy `gen` hoặc `clean` từ thư mục chứa file cấu hình. Script in đường dẫn ảnh chính ở `SAVED:` khi tạo ảnh mới và đường dẫn từng bản resize ở `VARIANTS:`.

```bash
node "$S/gemini-image.mjs" gen "<prompt>" public/images/hero.png
```

Dùng `"variants": []` để tắt bước tạo bản resize. Nếu dự án chưa có file cấu hình và đã tích hợp công cụ resize của Page Builder, script tiếp tục dùng quy trình của dự án đó.

---

## Lệnh hay dùng (tra nhanh)

Dùng `$S` ở bước 3 làm đường dẫn đến thư mục `scripts` của skill.

```bash
node "$S/gemini-image.mjs" login                                   # đăng nhập lại (hết phiên / đổi tài khoản)
node "$S/gemini-image.mjs" gen "<prompt>" duong/dan/anh.png        # tạo ảnh, sinh bản resize theo cấu hình
node "$S/gemini-image.mjs" gen "<prompt>" anh.png --keep-watermark # giữ logo Gemini
node "$S/gemini-image.mjs" gen "<prompt>" anh.png --headed --keep-open --timeout 300   # xem trình duyệt khi lỗi
node "$S/gemini-image.mjs" clean duong/dan/anh-co-san.png          # xử lý ảnh có sẵn, gồm bản resize theo cấu hình
php -d xdebug.mode=off "$S/make-band.php" vao.webp ra.webp 2000 333 left   # ghép dải dẹt, chủ thể bên trái (ra WebP)
php -d xdebug.mode=off "$S/optimize-image.php" anh-co-san.png             # đổi ảnh có sẵn sang WebP ≤ 2000px
```

---

## Đổi tài khoản / nhiều tài khoản

```powershell
# Windows: mỗi dự án một profile đăng nhập riêng
$env:GEMINI_PROFILE_DIR = "$env:USERPROFILE\.gemini-profile-du-an-a"
node "$S/gemini-image.mjs" login
```
```bash
# macOS / Linux
export GEMINI_PROFILE_DIR=~/.gemini-profile-du-an-a
node "$S/gemini-image.mjs" login
```
Dùng cùng biến `GEMINI_PROFILE_DIR` khi đăng nhập và khi tạo ảnh. Với Claude Code, có thể lưu biến này trong mục `env` của `<DỰ ÁN>/.claude/settings.local.json`.

Đăng xuất hẳn: xoá thư mục profile (`~/.gemini-playwright-profile` hoặc thư mục bạn đặt trong `GEMINI_PROFILE_DIR`).

> ⚠️ Thư mục profile chứa phiên đăng nhập Google: **không commit, không nén gửi người khác**.

---

## Gặp lỗi

| Thông báo | Làm gì |
|---|---|
| `thiếu thư viện playwright` | Bước 4: `npm install` trong thư mục `gemini-web-image` |
| `Executable doesn't exist ... chromium` | Cài Chrome, hoặc bước 4b |
| Mã thoát 3 / `chưa đăng nhập` | Bước 5 lại (`login`) |
| Google báo trình duyệt không an toàn | Bước 5, Cách 2 |
| `connect ECONNREFUSED 127.0.0.1:9222` | Đang đặt `GEMINI_CDP` mà Chrome debug chưa mở → chạy lại lệnh 2.1, hoặc bỏ `GEMINI_CDP` |
| `ProcessSingleton` / profile đang bị dùng | Có lệnh khác hoặc cửa sổ `--keep-open` còn mở → đóng, chạy lần lượt từng ảnh |
| `Gemini trả lời: ...` không có ảnh | Hết lượt tạo ảnh trong ngày / prompt bị từ chối → đọc câu trả lời, sửa prompt hoặc đợi |
| `hết thời gian chờ` | Thêm `--timeout 300`; vẫn lỗi thì `--headed --keep-open` để xem |
| PHP `Segmentation fault` | Do xdebug → luôn thêm `-d xdebug.mode=off` |
| `CẢNH BÁO: cấu hình resize` | Kiểm tra cú pháp JSON, tên trùng và giá trị `max` trong `gemini-image.config.json` |
| `CẢNH BÁO: không tạo được bản resize` | Kiểm tra quyền ghi vào thư mục ảnh và PHP GD hỗ trợ WebP ở bước 1 |
| `CẢNH BÁO: không đổi được sang webp` | PHP chưa có trong PATH, thiếu GD hoặc GD không hỗ trợ WebP → bước 1. Ảnh vẫn được lưu (PNG gốc) |
