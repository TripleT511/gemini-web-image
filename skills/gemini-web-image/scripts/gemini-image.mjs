#!/usr/bin/env node
// Tạo ảnh bằng Gemini web (gemini.google.com) với tài khoản Google đã đăng nhập.
//
// Lần đầu:   node gemini-image.mjs login
// Tạo ảnh:   node gemini-image.mjs gen "Generate an image: ..." public/images/hero.png
//
// Tuỳ chọn:
//   --headed          hiện cửa sổ trình duyệt (mặc định chạy ẩn)
//   --timeout <giây>  thời gian chờ ảnh tối đa (mặc định 180)
//   --keep-open       không đóng trình duyệt sau khi xong (để debug)
//   --keep-watermark  không xoá logo ngôi sao Gemini (mặc định tự xoá, xem watermark-core.js)
// Ảnh có sẵn:  node gemini-image.mjs clean <ảnh>   (xoá logo, đổi WebP, tạo bản resize theo cấu hình)
//
// Biến môi trường:
//   GEMINI_PROFILE_DIR  thư mục profile trình duyệt (mặc định ~/.gemini-playwright-profile)
//   GEMINI_CDP          nối vào Chrome đang mở có cổng debug, ví dụ http://localhost:9222
//                       (dùng khi Google chặn đăng nhập trong trình duyệt do Playwright mở)
//   GEMINI_URL          mặc định https://gemini.google.com/app
//
// Kết quả: in "SAVED: <đường dẫn tuyệt đối>" và thoát mã 0.
// Mã lỗi: 1 = lỗi chung/không ra ảnh, 2 = sai tham số/thiếu thư viện, 3 = chưa đăng nhập.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error("LỖI: thiếu thư viện playwright. Chạy trong thư mục skill: npm install");
  process.exit(2);
}

const OPTIMIZE_IMAGE_SCRIPT = fileURLToPath(new URL("./optimize-image.php", import.meta.url));

function makeVariants(out, force) {
  const config = path.resolve("gemini-image.config.json");
  if (!fs.existsSync(config)) {
    makePageBuilderVariants(out, force);
    return;
  }

  let variants;
  try {
    const contents = fs.readFileSync(config, "utf8").replace(/^\uFEFF/, "");
    ({ variants } = JSON.parse(contents));
    if (!Array.isArray(variants) || variants.some((variant) =>
      typeof variant?.name !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(variant.name) ||
      !Number.isSafeInteger(variant.max) || variant.max < 1
    )) {
      throw new Error("variants phải là danh sách gồm name (chữ thường, số, dấu gạch ngang) và max (số nguyên dương)");
    }
    if (new Set(variants.map(({ name }) => name)).size !== variants.length) {
      throw new Error("tên các bản resize phải khác nhau");
    }
  } catch (error) {
    console.warn(`CẢNH BÁO: cấu hình resize ${config}: ${error.message}`);
    return;
  }

  const { dir, name: basename } = path.parse(out);
  for (const { name, max } of variants) {
    const variant = path.join(dir, `${basename}-${name}.webp`);
    const result = runImageOptimizer(out, [`--max=${max}`, `--output=${variant}`]);
    if (result.status !== 0) {
      console.warn(`CẢNH BÁO: không tạo được bản resize ${variant}: ${(result.stderr || result.error?.message || "").trim().slice(0, 300)}`);
      continue;
    }
    console.log(`VARIANTS: ${variant}`);
  }
}

// Gọi công cụ resize của Page Builder nếu dự án đã có tích hợp này.
function makePageBuilderVariants(out, force) {
  const norm = out.replace(/\\/g, "/");
  const m = norm.match(/^(.*)\/storage\/uploads\/source\/(.+)$/);
  if (!m) return;
  const script = path.join(m[1], ".claude/skills/page-builder/scripts/media-variants.php");
  if (!fs.existsSync(script)) return;
  const sub = path.posix.dirname(m[2]);
  const args = ["-d", "xdebug.mode=off", script, ...(sub === "." ? [] : [sub]), ...(force ? ["--force"] : [])];
  const r = spawnSync("php", args, { cwd: m[1], encoding: "utf8" });
  console.log(r.status === 0 ? `VARIANTS: đã sinh thumbnail/medium/large (${sub})` : `CẢNH BÁO: media-variants lỗi: ${(r.stderr || r.error?.message || "").trim().slice(0, 300)}`);
}

function runImageOptimizer(out, args) {
  return spawnSync("php", ["-d", "xdebug.mode=off", OPTIMIZE_IMAGE_SCRIPT, out, ...args], { encoding: "utf8" });
}

// Đổi ảnh vừa lưu sang .webp, cạnh dài tối đa --max (mặc định 2000px) bằng optimize-image.php (PHP + GD).
// Trả về đường dẫn mới (đuôi .webp); thiếu PHP/GD hoặc có --no-webp thì giữ nguyên file.
function optimizeImage(out) {
  if (flag("--no-webp")) return out;
  const r = runImageOptimizer(out, [`--max=${opt("--max", "2000")}`]);
  const m = (r.stdout || "").match(/^WEBP: (.+?) \(\d+x\d+/m);
  if (r.status !== 0 || !m) {
    console.log(`CẢNH BÁO: không đổi được sang webp, giữ ảnh gốc: ${(r.stderr || r.error?.message || r.stdout || "").trim().slice(0, 300)}`);
    return out;
  }
  console.log(r.stdout.trim());
  return m[1];
}

// Xoá logo ngôi sao Gemini ở góc ảnh (watermark-core.js, chạy trong trang trắng vì cần canvas).
// Không nhận ra logo thì để nguyên ảnh. SynthID (watermark ẩn) không xoá được.
const MIME = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" };
async function cleanWatermark(context, out) {
  const page = await context.newPage();
  try {
    await page.addScriptTag({ path: fileURLToPath(new URL("./watermark-core.js", import.meta.url)) });
    const type = MIME[path.extname(out).toLowerCase()] || "image/png";
    const src = `data:${type};base64,${fs.readFileSync(out).toString("base64")}`;
    const r = await page.evaluate(([s, t]) => window.__cleanGemini(s, t), [src, type]);
    if (!r.found) return console.log(`WATERMARK: không thấy logo (score ${r.score.toFixed(2)}), giữ nguyên ảnh`);
    fs.writeFileSync(out, Buffer.from(r.dataUrl.split(",")[1], "base64"));
    console.log(`WATERMARK: đã xoá logo (${r.name}, score ${r.score.toFixed(2)})`);
  } catch (e) {
    console.log("CẢNH BÁO: xoá watermark lỗi, giữ nguyên ảnh:", e.message);
  } finally {
    await page.close().catch(() => {});
  }
}

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const opt = (name, def) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const positional = argv.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--timeout", "--max"].includes(argv[i - 1])));
const [mode, prompt, outArg] = positional;

const PROFILE_DIR = process.env.GEMINI_PROFILE_DIR || path.join(os.homedir(), ".gemini-playwright-profile");
const GEMINI_URL = process.env.GEMINI_URL || "https://gemini.google.com/app";
const CDP = process.env.GEMINI_CDP;
const TIMEOUT_MS = Number(opt("--timeout", "180")) * 1000;
const HEADED = flag("--headed") || mode === "login";

if (!["login", "gen", "clean"].includes(mode) || (mode !== "login" && !prompt)) {
  console.error('Cách dùng:\n  node gemini-image.mjs login\n  node gemini-image.mjs gen "<prompt>" [out.png] [--headed] [--timeout 180] [--keep-watermark] [--max 2000] [--no-webp]\n  node gemini-image.mjs clean <ảnh-có-sẵn>');
  process.exit(2);
}

// clean: áp dụng pipeline xử lý cho ảnh có sẵn.
if (mode === "clean") {
  const out = path.resolve(prompt);
  const browser = await chromium.launch({ channel: "chrome" }).catch(() => chromium.launch());
  await cleanWatermark(await browser.newContext(), out);
  await browser.close();
  makeVariants(optimizeImage(out), true);
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openContext() {
  if (CDP) {
    const browser = await chromium.connectOverCDP(CDP);
    const context = browser.contexts()[0] || (await browser.newContext());
    return { context, close: async () => {} }; // không đóng Chrome của người dùng
  }
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  const base = {
    headless: !HEADED,
    acceptDownloads: true,
    viewport: { width: 1280, height: 900 },
    ignoreDefaultArgs: ["--enable-automation"],
    args: ["--disable-blink-features=AutomationControlled"],
  };
  let context;
  try {
    context = await chromium.launchPersistentContext(PROFILE_DIR, { ...base, channel: "chrome" });
  } catch {
    context = await chromium.launchPersistentContext(PROFILE_DIR, base); // Chromium của Playwright
  }
  return { context, close: () => context.close() };
}

async function isSignedOut(page) {
  if (/accounts\.google\.com/.test(page.url())) return true;
  const signIn = page.getByRole("link", { name: /^(sign in|đăng nhập)$/i })
    .or(page.getByRole("button", { name: /^(sign in|đăng nhập)$/i }));
  return (await signIn.count()) > 0;
}

function promptBox(page) {
  return page.locator('rich-textarea [contenteditable="true"]')
    .or(page.getByRole("textbox", { name: /prompt|nhập|enter|ask|hỏi/i }))
    .or(page.locator('div[contenteditable="true"]'))
    .first();
}

// Lấy danh sách ảnh "lớn" (ảnh tạo ra), bỏ qua avatar/icon.
async function bigImages(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("img")]
      .filter((img) => img.complete && img.naturalWidth >= 256 && img.naturalHeight >= 256)
      .filter((img) => !/avatar|profile|logo/i.test(img.src + " " + (img.alt || "")))
      .map((img) => img.src)
  );
}

async function lastResponseText(page) {
  return page.evaluate(() => {
    const els = document.querySelectorAll("model-response, message-content, .model-response-text");
    const el = els[els.length - 1];
    return el ? el.innerText.trim().slice(0, 600) : "";
  });
}

// Ghi lại dữ liệu các ảnh trình duyệt tải về (để lấy ảnh mà không cần fetch lại).
const capturedImages = new Map(); // url -> Buffer
function captureImages(page) {
  page.on("response", async (res) => {
    try {
      const ct = res.headers()["content-type"] || "";
      if (!ct.startsWith("image/") || ct.includes("svg")) return;
      const body = await res.body();
      if (body.length > 20000) capturedImages.set(res.url(), body);
    } catch { /* bỏ qua */ }
  });
}

const DOWNLOAD_NAME = /download|tải.*xuống|tải về|tải xuống/i;

async function tryDownloadButton(page, img, out) {
  // Nút tải thường chỉ hiện khi rê chuột vào ảnh; có khi phải mở ảnh lớn trước.
  for (const step of ["hover", "open"]) {
    try {
      if (step === "hover") await img.hover({ timeout: 5000 });
      else { await img.click({ timeout: 5000 }); await sleep(1500); }
      const btn = page.getByRole("button", { name: DOWNLOAD_NAME })
        .or(page.locator('[aria-label*="ownload" i], [aria-label*="Tải" i][aria-label*="xuống" i], [mattooltip*="ownload" i]'))
        .last();
      if (!(await btn.count())) continue;
      const [dl] = await Promise.all([
        page.waitForEvent("download", { timeout: 45000 }),
        btn.click({ timeout: 5000 }),
      ]);
      await dl.saveAs(out);
      if (step === "open") await page.keyboard.press("Escape").catch(() => {});
      return true;
    } catch { /* thử bước tiếp theo */ }
  }
  await page.keyboard.press("Escape").catch(() => {});
  return false;
}

async function saveImage(page, context, src, out) {
  const img = page.locator(`img[src="${src.replace(/"/g, '\\"')}"]`).last();

  // 1) Nút tải xuống bản full size của Gemini.
  if (await tryDownloadButton(page, img, out)) return "download";

  // 2) Dữ liệu ảnh trình duyệt đã tải khi hiển thị.
  let buf = capturedImages.get(src);
  if (!buf && !src.startsWith("http") && capturedImages.size) {
    buf = [...capturedImages.values()].sort((a, b) => b.length - a.length)[0];
  }
  if (buf) { fs.writeFileSync(out, buf); return "captured"; }

  // 3) Tải lại bằng cookie của trình duyệt.
  if (src.startsWith("http")) {
    try {
      const res = await context.request.get(src, { headers: { Referer: "https://gemini.google.com/" } });
      if (res.ok()) { fs.writeFileSync(out, await res.body()); return "fetch"; }
    } catch { /* thử cách cuối */ }
  }

  // 4) Cuối cùng: chụp màn hình phần tử ảnh (chất lượng thấp hơn).
  await img.scrollIntoViewIfNeeded().catch(() => {});
  await img.screenshot({ path: out });
  return "screenshot - chất lượng thấp hơn bản gốc";
}

const { context, close } = await openContext();
let exitCode = 0;
try {
  const page = await context.newPage();
  await page.goto(GEMINI_URL, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});

  if (mode === "login") {
    console.log("Đăng nhập Google trong cửa sổ vừa mở, đợi trang Gemini hiện ô chat rồi ĐÓNG cửa sổ.");
    await new Promise((resolve) => context.on("close", resolve));
    console.log("Đã lưu phiên đăng nhập vào:", PROFILE_DIR);
    process.exit(0);
  }

  if (await isSignedOut(page)) {
    console.error("LỖI: chưa đăng nhập Gemini. Chạy: node gemini-image.mjs login");
    exitCode = 3;
  } else {
    const before = new Set(await bigImages(page));
    const box = promptBox(page);
    await box.waitFor({ state: "visible", timeout: 30000 });
    captureImages(page);
    await box.click();
    await page.keyboard.insertText(prompt);
    await sleep(300);
    await page.keyboard.press("Enter");

    const deadline = Date.now() + TIMEOUT_MS;
    let src = null;
    while (Date.now() < deadline) {
      await sleep(2500);
      const fresh = (await bigImages(page)).filter((s) => !before.has(s));
      if (fresh.length) {
        await sleep(2000); // chờ ảnh tải xong hẳn
        const again = (await bigImages(page)).filter((s) => !before.has(s));
        src = again[again.length - 1] || fresh[fresh.length - 1];
        break;
      }
    }

    if (!src) {
      const text = await lastResponseText(page);
      console.error("LỖI: hết thời gian chờ mà Gemini không trả về ảnh.");
      if (text) console.error("Gemini trả lời:", text);
      exitCode = 1;
    } else {
      const out = path.resolve(outArg || path.join("generated-images", `gemini-${Date.now()}.png`));
      fs.mkdirSync(path.dirname(out), { recursive: true });
      const existed = fs.existsSync(out);
      const how = await saveImage(page, context, src, out);
      const text = await lastResponseText(page);
      if (text) console.log("Gemini ghi chú:", text.replace(/\s+/g, " ").slice(0, 300));
      if (!flag("--keep-watermark")) await cleanWatermark(context, out);
      // webp + giới hạn 2000px TRƯỚC khi in SAVED: đường dẫn in ra là file cuối cùng (đuôi .webp)
      const final = optimizeImage(out);
      console.log(`SAVED: ${final} (${how})`);
      makeVariants(final, existed);
    }
  }
  if (flag("--keep-open")) {
    console.log("--keep-open: đóng cửa sổ trình duyệt để kết thúc.");
    await new Promise((resolve) => context.on("close", resolve));
  }
} catch (e) {
  console.error("LỖI:", e.message);
  exitCode = 1;
} finally {
  await close().catch(() => {});
}
process.exit(exitCode);
