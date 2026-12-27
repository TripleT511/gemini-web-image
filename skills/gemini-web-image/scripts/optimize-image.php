<?php
/**
 * optimize-image.php: đổi một ảnh sang .webp và giới hạn cạnh dài (mặc định 2000px).
 * Chạy độc lập, chỉ cần PHP + GD (không cần CMS). gemini-image.mjs tự gọi sau khi lưu ảnh.
 *
 *   php optimize-image.php <ảnh> [--max=2000] [--quality=85] [--keep] [--output=<bản-resize.webp>]
 *
 * - jpg/png/gif tĩnh -> <tên>.webp cùng thư mục, xoá file gốc (--keep: giữ lại).
 * - Ảnh đã là .webp: chỉ thu nhỏ nếu cạnh dài > max.
 * - --output: ghi một bản WebP riêng và giữ ảnh đầu vào.
 * - svg / định dạng khác: giữ nguyên.
 * In dòng `WEBP: <đường dẫn mới> (RxC, KB)` để biết đường dẫn dùng cho field ảnh.
 */

$args = array_slice($argv, 1);
$opt  = fn($k, $d) => ($m = preg_grep('/^--'.$k.'=/', $args)) ? substr(reset($m), strlen($k) + 3) : $d;
$file = array_values(array_filter($args, fn($a) => !str_starts_with($a, '--')))[0] ?? '';
$max = (int)$opt('max', 2000);
$output = $opt('output', null);

if ($file === '' || !is_file($file)) { fwrite(STDERR, "Cú pháp: php optimize-image.php <ảnh> [--max=2000] [--quality=85] [--keep] [--output=<bản-resize.webp>]\n"); exit(2); }
if (!extension_loaded('gd') || !function_exists('imagewebp')) { fwrite(STDERR, "Cần PHP GD có hỗ trợ WebP.\n"); exit(2); }
if ($max < 1) {
    fwrite(STDERR, "--max phải là số nguyên dương.\n");
    exit(2);
}
if ($output !== null && (strtolower(pathinfo($output, PATHINFO_EXTENSION)) !== 'webp' || realpath($output) === realpath($file))) {
    fwrite(STDERR, "--output phải là đường dẫn .webp khác ảnh đầu vào.\n");
    exit(2);
}

try {
    $r = optimize_image_webp($file, $max, (int)$opt('quality', 85), in_array('--keep', $args, true), $output);
} catch (RuntimeException $error) {
    fwrite(STDERR, $error->getMessage() . "\n");
    exit(1);
}

if ($r === null) {
    if ($output !== null) {
        fwrite(STDERR, "Không đọc được ảnh raster: $file\n");
        exit(1);
    }
    echo "WEBP: bỏ qua (không phải ảnh raster đọc được): $file\n";
    exit(0);
}

printf("WEBP: %s (%dx%d, %d KB)\n", $r['path'], $r['w'], $r['h'], round(filesize($r['path']) / 1024));

/** Trả về ['path','w','h'] hoặc null nếu không xử lý. */
function optimize_image_webp(string $file, int $max, int $quality, bool $keep, ?string $output): ?array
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

    // Ảnh WebP đã đủ nhỏ có thể dùng lại mà không nén thêm.
    $canReuseWebp = $ext === 'webp' && max($w, $h) <= $max;
    if ($canReuseWebp && $output === null) return ['path' => $file, 'w' => $w, 'h' => $h];

    imagepalettetotruecolor($im);

    if (max($w, $h) > $max) {
        $s  = $max / max($w, $h);
        $nw = max(1, (int)round($w * $s));
        $nh = max(1, (int)round($h * $s));
        $dst = imagecreatetruecolor($nw, $nh);
        imagealphablending($dst, false);
        imagesavealpha($dst, true);
        imagefill($dst, 0, 0, imagecolorallocatealpha($dst, 0, 0, 0, 127));
        imagecopyresampled($dst, $im, 0, 0, 0, 0, $nw, $nh, $w, $h);
        $im = $dst; $w = $nw; $h = $nh;
    }

    imagealphablending($im, false);
    imagesavealpha($im, true);

    if ($output !== null) {
        write_webp_variant($file, $output, $im, $quality, $canReuseWebp);
        return ['path' => $output, 'w' => $w, 'h' => $h];
    }

    $out = $ext === 'webp' ? $file : preg_replace('/\.[^.\/\\\\]+$/', '', $file).'.webp';

    // Trùng tên (vd x.jpg và x.png cùng thư mục) -> thêm hậu tố
    for ($n = 2; $ext !== 'webp' && file_exists($out); $n++) {
        $out = preg_replace('/\.[^.\/\\\\]+$/', '', $file)."-$n.webp";
    }

    imagewebp($im, $out, $quality);

    if (!$keep && $out !== $file) @unlink($file);

    return ['path' => $out, 'w' => $w, 'h' => $h];
}

function write_webp_variant(string $file, string $output, GdImage $image, int $quality, bool $canReuseWebp): void
{
    $temp = dirname($output) . DIRECTORY_SEPARATOR . '.gemini-resize-' . bin2hex(random_bytes(16));
    try {
        $written = $canReuseWebp ? @copy($file, $temp) : @imagewebp($image, $temp, $quality);
        if (!$written || !is_file($temp) || filesize($temp) === 0 || !@rename($temp, $output)) {
            throw new RuntimeException("Không ghi được bản WebP: $output");
        }
    } finally {
        if (is_file($temp)) @unlink($temp);
    }
}
