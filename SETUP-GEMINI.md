# Cài đặt skill `gemini-web-image` — từng bước

Làm lần lượt từ bước 1 → 7. Mỗi bước có lệnh cho **Windows (PowerShell)** và **macOS/Linux (bash)** — chép nguyên khối dán vào terminal.
Mất khoảng 10 phút. Chỉ làm một lần mỗi máy (bước 3 làm cho mỗi dự án nếu cài skill theo dự án).

> Quy ước: `<DỰ ÁN>` = thư mục gốc dự án. Ví dụ dưới đây cài skill **vào dự án** (`<DỰ ÁN>/.claude/skills/`). Cài cho riêng mình, mọi dự án thì thay bằng `~/.claude/skills/` (Windows: `$env:USERPROFILE\.claude\skills\`).

---

## Bước 1 — Kiểm tra máy

**Windows**
```powershell
node -v                     # cần v20 trở lên
php -v                      # cần để đổi ảnh sang WebP (optimize-image.php), make-band.php, dự án SkillDo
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

**Clone bằng Git** (PowerShell, macOS hoặc Linux). Thay `OWNER/REPO` bằng tên tài khoản và tên repo trên GitHub.

```bash
git clone "https://github.com/OWNER/REPO.git" claude-image-skills
cd claude-image-skills
```

**Tải ZIP** bằng nút **Code → Download ZIP** trên GitHub. Giải nén rồi mở terminal tại thư mục chứa `README.md` và `skills/`.

---

## Bước 3 — Chép skill vào dự án

`model-router` là skill chung (chia việc theo model cho mọi loại task). **Đã có `model-router` ở tài khoản claude.ai hoặc ở `~/.claude/skills/` thì bỏ dòng chép `model-router`** — hai bản trùng tên dễ gọi nhầm. Chạy các lệnh dưới đây từ thư mục chứa `skills/`.

**Windows**
```powershell
$P = "D:\duong\dan\du-an"          # <DỰ ÁN>
New-Item -ItemType Directory -Force "$P\.claude\skills" | Out-Null
Copy-Item -Recurse -Force .\skills\gemini-web-image "$P\.claude\skills\"
Copy-Item -Recurse -Force .\skills\model-router     "$P\.claude\skills\"   # bỏ nếu đã có
```

**macOS / Linux**
```bash
P=~/duong/dan/du-an                # <DỰ ÁN>
mkdir -p "$P/.claude/skills"
cp -r skills/gemini-web-image "$P/.claude/skills/"
cp -r skills/model-router     "$P/.claude/skills/"   # bỏ nếu đã có
```

Repo dùng git thì thêm vào `.gitignore` của dự án:
```
.claude/skills/gemini-web-image/node_modules/
```

---

## Bước 4 — Cài thư viện

**Windows**
```powershell
cd "$P\.claude\skills\gemini-web-image"
npm install
```

**macOS / Linux**
```bash
cd "$P/.claude/skills/gemini-web-image"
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

**2.4 Cho Claude Code luôn dùng Chrome này** — tạo/sửa `<DỰ ÁN>/.claude/settings.local.json` (file riêng của bạn, không commit):
```json
{
  "env": { "GEMINI_CDP": "http://localhost:9222" }
}
```
Chạy tay trong terminal thì đặt biến trước:
```powershell
$env:GEMINI_CDP = "http://localhost:9222"      # Windows
```
```bash
export GEMINI_CDP=http://localhost:9222        # macOS / Linux
```

> Cách 2: mỗi lần khởi động lại máy phải chạy lại lệnh 2.1 (đăng nhập vẫn còn, không cần làm lại 2.2). Script không đóng Chrome của bạn sau khi tạo ảnh.

---

## Bước 6 — Tạo thử một ảnh

```bash
node scripts/gemini-image.mjs gen "Generate an image: a red apple on a white table, wide 16:9." test-apple.png
```

Kết quả đúng (mất 30–90 giây):
```
WATERMARK: đã xoá logo (Classic Corner (Adaptive) (96px), score 1.00)
WEBP: ...\test-apple.webp (2000x1125, 120 KB)
SAVED: ...\test-apple.webp (download)
```
Mở `test-apple.webp` xem (file `.png` đã được đổi sang `.webp`), góc dưới phải không còn ngôi sao Gemini → xoá file thử:
```powershell
Remove-Item test-apple.webp     # Windows
```
```bash
rm test-apple.webp              # macOS / Linux
```

Thử công cụ ghép dải (tuỳ chọn, cần PHP + GD):
```bash
php -d xdebug.mode=off scripts/make-band.php test-apple.webp band-test.webp 2000 333 right
```

---

## Bước 7 — Cho phép Claude chạy lệnh không hỏi lại

Thêm vào `<DỰ ÁN>/.claude/settings.json` (cả team) hoặc `<DỰ ÁN>/.claude/settings.local.json` (riêng bạn). Đã có file thì gộp vào mảng `allow` sẵn có:

```json
{
  "permissions": {
    "allow": [
      "Bash(node .claude/skills/gemini-web-image/scripts/gemini-image.mjs:*)",
      "Bash(php -d xdebug.mode=off .claude/skills/gemini-web-image/scripts/make-band.php:*)",
      "Bash(php -d xdebug.mode=off .claude/skills/gemini-web-image/scripts/optimize-image.php:*)",
      "Bash(php -d xdebug.mode=off .claude/skills/page-builder/scripts/media-variants.php:*)"
    ]
  }
}
```
Dòng `media-variants.php` chỉ cần cho dự án SkillDo CMS. Cài skill ở `~/.claude/skills/` thì sửa đường dẫn cho khớp.

Khởi động lại Claude Code (hoặc `/reload-skills`) để nhận skill mới. Gõ thử trong Claude Code:
```
Tạo một ảnh banner 16:9 về dụng cụ điện cầm tay, lưu vào test-banner.png
```
Claude sẽ tự dùng skill, in `SAVED:` và báo `đường dẫn — prompt`.

---

## Lệnh hay dùng (tra nhanh)

```bash
# đứng ở <DỰ ÁN>
S=.claude/skills/gemini-web-image/scripts

node $S/gemini-image.mjs login                                   # đăng nhập lại (hết phiên / đổi tài khoản)
node $S/gemini-image.mjs gen "<prompt>" duong/dan/anh.png        # tạo ảnh (tự xoá logo, tự resize SkillDo)
node $S/gemini-image.mjs gen "<prompt>" anh.png --keep-watermark # giữ logo Gemini
node $S/gemini-image.mjs gen "<prompt>" anh.png --headed --keep-open --timeout 300   # xem trình duyệt khi lỗi
node $S/gemini-image.mjs clean duong/dan/anh-co-san.png          # chỉ xoá logo cho ảnh có sẵn
php -d xdebug.mode=off $S/make-band.php vao.webp ra.webp 2000 333 left   # ghép dải dẹt, chủ thể bên trái (ra WebP)
php -d xdebug.mode=off $S/optimize-image.php anh-co-san.png             # đổi ảnh có sẵn sang WebP ≤ 2000px

# SkillDo: tự sinh bản thumbnail/medium/large (script gen đã tự làm; chạy tay khi cần)
php -d xdebug.mode=off .claude/skills/page-builder/scripts/media-variants.php demo --force
```
(Windows PowerShell: thay `S=...` bằng `$S = ".claude/skills/gemini-web-image/scripts"` và dùng `$S` y như trên.)

---

## Đổi tài khoản / nhiều tài khoản

```powershell
# Windows: mỗi dự án một profile đăng nhập riêng
$env:GEMINI_PROFILE_DIR = "$env:USERPROFILE\.gemini-profile-du-an-a"
node .claude/skills/gemini-web-image/scripts/gemini-image.mjs login
```
```bash
# macOS / Linux
export GEMINI_PROFILE_DIR=~/.gemini-profile-du-an-a
node .claude/skills/gemini-web-image/scripts/gemini-image.mjs login
```
Muốn cố định cho một dự án: đặt `GEMINI_PROFILE_DIR` trong `env` của `<DỰ ÁN>/.claude/settings.local.json` (như bước 5, Cách 2.4).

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
| `CẢNH BÁO: media-variants lỗi` | PHP chưa có trong PATH hoặc thiếu GD → bước 1 |
| `CẢNH BÁO: không đổi được sang webp` | PHP chưa có trong PATH, thiếu GD hoặc GD không hỗ trợ WebP → bước 1. Ảnh vẫn được lưu (PNG gốc) |
