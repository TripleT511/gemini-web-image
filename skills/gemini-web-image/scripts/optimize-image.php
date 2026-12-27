<?php
/**
 * optimize-image.php: đổi một ảnh sang .webp và giới hạn cạnh dài (mặc định 2000px).
 * Chạy độc lập, chỉ cần PHP + GD (không cần CMS). gemini-image.mjs tự gọi sau khi lưu ảnh.
 *
 *   php optimize-image.php <ảnh> [--max=2000] [--quality=85] [--keep]
 *
 * - jpg/png/gif tĩnh -> <tên>.webp cùng thư mục, xoá file gốc (--keep: giữ lại).
 * - Ảnh đã là .webp: chỉ thu nhỏ nếu cạnh dài > max.
 * - svg / định dạng khác: giữ nguyên.
 * In dòng `WEBP: <đường dẫn mới> (RxC, KB)` để biết đường dẫn dùng cho field ảnh.
 */

$args = array_slice($argv, 1);
$opt  = fn($k, $d) => ($m = preg_grep('/^--'.$k.'=/', $args)) ? substr(reset($m), strlen($k) + 3) : $d;
$file = array_values(array_filter($args, fn($a) => !str_starts_with($a, '--')))[0] ?? '';

if ($file === '' || !is_file($file)) { fwrite(STDERR, "Cú pháp: php optimize-image.php <ảnh> [--max=2000] [--quality=85] [--keep]\n"); exit(2); }
if (!extension_loaded('gd') || !function_exists('imagewebp')) { fwrite(STDERR, "Cần PHP GD có hỗ trợ WebP.\n"); exit(2); }

$r = optimize_image_webp($file, (int)$opt('max', 2000), (int)$opt('quality', 85), in_array('--keep', $args, true));

if ($r === null) { echo "WEBP: bỏ qua (không phải ảnh raster đọc được): $file\n"; exit(0); }

printf("WEBP: %s (%dx%d, %d KB)\n", $r['path'], $r['w'], $r['h'], round(filesize($r['path']) / 1024));

/** Trả về ['path','w','h'] hoặc null nếu không xử lý. */
function optimize_image_webp(string $file, int $max, int $quality, bool $keep): ?array
{
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));

    $im = match ($ext) {
        'jpg', 'jpeg' => @imagecreatefromjpeg($file),
        'png'         => @imagecreatefrompng($file),
        'gif'         => @imagecreatefromgif($file),
        'webp'        => @imagecreatefromwebp($file),
        default       => false,
    };

    if (!$im) return null;

    $w = imagesx($im); $h = imagesy($im);

    // Ảnh webp đã đủ nhỏ: không ghi lại (tránh nén chồng giảm chất lượng)
    if ($ext === 'webp' && max($w, $h) <= $max) return ['path' => $file, 'w' => $w, 'h' => $h];

    imagepalettetotruecolor($im);

    if (max($w, $h) > $max) {
        $s  = $max / max($w, $h);
        $nw = (int)round($w * $s); $nh = (int)round($h * $s);
        $dst = imagecreatetruecolor($nw, $nh);
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
        imagecopyresampled($dst, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
        $im = $dst; $w = $nw; $h = $nh;
    }

    imagealphablending($im, false);
    imagesavealpha($im, true);

    $out = $ext === 'webp' ? $file : preg_replace('/\.[^.\/\\\\]+$/', '', $file).'.webp';

    // Trùng tên (vd x.jpg và x.png cùng thư mục) -> thêm hậu tố
    for ($n = 2; $ext !== 'webp' && file_exists($out); $n++) {
        $out = preg_replace('/\.[^.\/\\\\]+$/', '', $file)."-$n.webp";
    }

    imagewebp($im, $out, $quality);

    if (!$keep && $out !== $file) @unlink($file);

    return ['path' => $out, 'w' => $w, 'h' => $h];
}
