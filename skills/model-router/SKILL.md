---
name: model-router
description: Dùng khi làm task nhiều bước trong Claude Code: chia việc và giao từng phần cho model rẻ nhất đủ sức (haiku/sonnet/opus) để tiết kiệm quota. Việc tạo ảnh bitmap thì giao cho Gemini qua skill gemini-web-image.
---

# Model Router: chọn model theo từng phần việc

Mục tiêu: phần việc nào dễ thì giao cho model rẻ, chỉ dùng model đắt cho phần thật sự cần suy luận sâu. Session chính đóng vai điều phối (lập kế hoạch, ghép kết quả, quyết định), còn việc nặng tay chân giao cho subagent qua tool `Agent` với tham số `model`.

## 1. Bảng chọn model

| Model | Dùng cho | Ví dụ |
|---|---|---|
| `haiku` (rẻ nhất, nhanh) | Việc cơ học, đúng/sai rõ ràng, ít suy luận | Tìm file/grep symbol, đọc và tóm tắt file/log dài, đổi tên hàng loạt, format, viết docstring/comment, sinh test data, sửa lint, viết commit message, chạy lệnh rồi báo kết quả |
| `sonnet` (mặc định cho code) | Code thông thường, có ngữ cảnh vừa phải | Implement feature theo spec rõ, viết unit test, refactor trong 1–3 file, fix bug đã biết nguyên nhân, viết script, review code nhỏ |
| `opus` (đắt) | Cần suy luận sâu, sai thì tốn kém | Thiết kế kiến trúc, debug lỗi khó/chưa rõ nguyên nhân, race condition, bảo mật, refactor lớn nhiều module, review PR quan trọng, quyết định trade-off |
| `inherit` / không truyền | Khi phần việc gắn chặt với ngữ cảnh session chính | Tự làm luôn trong session chính |
| **Gemini** (ngoài Claude, qua skill `gemini-web-image`) | Mọi việc tạo/chỉnh **ảnh bitmap** | Ảnh hero, banner, thumbnail, ảnh minh họa bài viết, ảnh sản phẩm, background |
| `fable` | **Không dùng** trừ khi người dùng yêu cầu rõ | Tiêu hao quota nhanh hơn cả opus |

Quy tắc vàng: **bắt đầu từ model rẻ nhất có khả năng làm được**. Chỉ nâng cấp khi có lý do cụ thể (yêu cầu mơ hồ, nhiều file liên quan, đã thử model rẻ mà hỏng).

## 2. Quy trình

1. **Phân rã task** thành các phần việc độc lập, mỗi phần kèm model dự kiến, ví dụ: `[haiku] Tìm tất cả chỗ gọi fetchUser`. Có tool task list thì ghi vào đó, không có thì liệt kê ngắn trong câu trả lời.
2. **Chấm độ khó** từng phần theo 4 câu hỏi:
   - Kết quả có kiểm tra được dễ dàng không? (có → hạ model)
   - Có cần hiểu nhiều file/kiến trúc cùng lúc không? (có → nâng model)
   - Sai thì hậu quả lớn không (dữ liệu, bảo mật, production)? (có → nâng model)
   - Spec đã rõ ràng chưa? (chưa → nâng model, hoặc để opus làm spec trước rồi giao sonnet/haiku làm)
3. **Giao việc** bằng `Agent` với `model` tương ứng. Prompt cho subagent phải tự đủ ngữ cảnh vì subagent bắt đầu từ đầu: nêu mục tiêu, file/đường dẫn liên quan, ràng buộc, và định dạng kết quả trả về (ngắn gọn, chỉ kết luận + đường dẫn + diff, không dump nguyên file).
4. **Chạy song song** các phần việc độc lập trong cùng một lượt gọi tool.
5. **Kiểm tra kết quả** ở session chính. Nếu model rẻ làm hỏng hoặc thiếu: giao lại một lần với model cao hơn một bậc (haiku → sonnet → opus), kèm mô tả lỗi lần trước. Không lặp lại cùng model quá 1 lần.

## 2b. Việc tạo ảnh: giao cho Gemini

- Cần ảnh bitmap → dùng skill `gemini-web-image`: Claude chỉ viết prompt rồi chạy **một lệnh** script, nhận về đường dẫn file. Rất ít token, không cần subagent.
- **Không** tự vẽ ảnh minh họa bằng SVG/canvas/HTML khi người dùng cần ảnh thật (tốn nhiều token output, kết quả kém hơn). SVG chỉ dùng cho icon/logo đơn giản hoặc khi người dùng yêu cầu.
- **Không** dùng công cụ trình duyệt (Playwright MCP / Claude in Chrome) để tự lái Gemini — mỗi snapshot trang tốn hàng nghìn token. Chỉ dùng khi script hỏng và người dùng đồng ý sửa script; khi đó giao việc sửa cho subagent `sonnet`.
- Nhiều ảnh: chạy script **tuần tự** (dùng chung profile trình duyệt), không song song.
- **Không** tự mở ảnh ra kiểm tra và **không** tự tạo lại: người dùng sẽ tự xem và yêu cầu tạo lại nếu cần. (Được xem trang bằng trình duyệt để kiểm bố cục/khung cắt — đó là kiểm giao diện, không phải chấm ảnh.)
- Khi trang/section cần ảnh thật thì tự dùng `gemini-web-image` luôn, không chờ người dùng nhắc, không dùng placeholder.

## 3. Khi nào KHÔNG nên giao subagent

Mỗi subagent phải đọc lại ngữ cảnh từ đầu, nên giao việc cũng tốn token. Tự làm trong session chính khi:
- Việc chỉ mất 1–2 lệnh (đọc 1 file nhỏ, sửa 1 dòng).
- Phần việc phụ thuộc chặt vào ngữ cảnh đã thảo luận dài với người dùng.
- Prompt để giải thích cho subagent còn dài hơn việc tự làm.
- Thao tác ghi đè dữ liệu dùng chung mà người dùng có thể đang sửa song song (vd publish cây Page Builder): luôn để session chính làm, lấy bản mới nhất ngay trước khi ghi.

Giao subagent khi: việc tự chứa, kết quả trả về ngắn hơn nhiều so với lượng thứ phải đọc (ví dụ quét 30 file để tìm 3 chỗ), hoặc có nhiều phần chạy song song được.

## 4. Mẫu phân bổ thường gặp

- **Fix bug**: `haiku` tìm và đọc code/log liên quan → `opus` (nếu chưa rõ nguyên nhân) hoặc `sonnet` (nếu đã rõ) chẩn đoán và sửa → `haiku` chạy test, báo kết quả.
- **Feature mới**: `opus` viết thiết kế/spec ngắn → `sonnet` implement từng phần (song song nếu độc lập) → `haiku` viết docs, format, commit message.
- **Refactor đổi tên/API hàng loạt**: `sonnet` làm 1 file mẫu → `haiku` áp dụng cùng pattern cho các file còn lại.
- **Code review**: `haiku` tóm tắt diff theo file → `opus` review các file rủi ro cao, `sonnet` review phần còn lại.
- **Trang web/theme có ảnh**: `sonnet` dựng layout + code → **Gemini** (`gemini-web-image`) tạo các ảnh cần thiết, lưu thẳng vào thư mục ảnh của dự án → `haiku` chèn ảnh, viết `alt`, chạy kiểm tra trang.

## 5. Báo cáo

Khi xong, tóm tắt một dòng cho người dùng: đã giao bao nhiêu phần cho mỗi model (kể cả số ảnh giao cho Gemini), phần nào phải nâng cấp model và vì sao. Không cần kể chi tiết từng bước.

## Mẹo thêm cho người dùng

- Đặt model session chính bằng `/model sonnet` cho việc hằng ngày; chỉ chuyển `/model opus` khi cả session là việc khó. Session chính dùng sonnet + skill này giao phần khó cho opus thường tiết kiệm hơn chạy cả session bằng opus.
- Có thể tạo sẵn subagent trong `.claude/agents/` với frontmatter `model: haiku` (ví dụ agent `searcher`, `test-runner`) để luôn chạy bằng model rẻ.
