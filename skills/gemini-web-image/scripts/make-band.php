<?php
// Ghép ảnh Gemini (~2.4:1) thành dải ngang rất dẹt (mặc định 2000x333 = 6:1) cho banner/khung kiểu "dải":
// giữ trọn chủ thể ở một bên (phải/trái), bỏ phần nền trống bên kia, mép trong + mép trên mờ dần (nền trong suốt) để hoà vào nền khối.
// Dùng:  php -d xdebug.mode=off make-band.php <ảnh-vào> <ảnh-ra.webp> [rộng=2000] [cao=333] [right|left=right]
// Ảnh vào: png/jpg/webp. Ảnh ra luôn là .webp (đuôi khác tự đổi), rộng tối đa 2000px (quy tắc ảnh trong uploads/source).
// Cần extension GD. Bên chọn phải trùng bên có chủ thể trong ảnh vào (ghi rõ trong prompt) và là bên KHÔNG có chữ của khung.
[$in, $out] = [$argv[1], dirname($argv[2]).'/'.pathinfo($argv[2], PATHINFO_FILENAME).'.webp'];
$src = imagecreatefromstring(file_get_contents($in)); imagepalettetotruecolor($src); $sw = imagesx($src); $sh = imagesy($src);
$left = ($argv[5] ?? "right") === "left";
if ($left) imageflip($src, IMG_FLIP_HORIZONTAL);   // xử lý như bên phải rồi lật lại -> ảnh ra đúng chiều gốc
$cx = (int) ($sw * 0.40);                       // bỏ 40% bên trái (chỉ là nền gradient)
$cy = (int) ($sh * 0.12); $ch = $sh - 2 * $cy;   // cắt 12% trên/dưới (chỉ là tia lửa, nền) cho sản phẩm to hơn
$W = (int) ($argv[3] ?? 2000); $H = (int) ($argv[4] ?? 333);
if (max($W, $H) > 2000) { $k = 2000 / max($W, $H); $W = (int) round($W * $k); $H = (int) round($H * $k); }
$pw = (int) round(($sw - $cx) * $H / $ch);
$dst = imagecreatetruecolor($W, $H); imagealphablending($dst, false); imagesavealpha($dst, true);
imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
$part = imagecreatetruecolor($pw, $H); imagecopyresampled($part, $src, 0, 0, $cx, $cy, $pw, $H, $sw - $cx, $ch);
$fade = (int) ($pw * 0.35); $x0 = $W - $pw;
for ($x = 0; $x < $pw; $x++) {
    $ax = $x < $fade ? 1 - $x / $fade : 0;       // mờ dần mép trái
    for ($y = 0; $y < $H; $y++) {
        $ay = $y < $H / 4 ? 1 - $y / ($H / 4) : 0;            // mờ dần mép trên (che vệt tối của ảnh gốc)
        $a = 1 - (1 - $ax) * (1 - $ay);                // 0 = đặc, 1 = trong suốt
        $c = imagecolorat($part, $x, $y);
        imagesetpixel($dst, $x0 + $x, $y, imagecolorallocatealpha($dst, ($c >> 16) & 255, ($c >> 8) & 255, $c & 255, (int) round(127 * $a)));
    }
}
if ($left) imageflip($dst, IMG_FLIP_HORIZONTAL);
imagewebp($dst, $out, 85);
echo "OK $W x $H, sản phẩm rộng {$pw}px -> $out\n";
