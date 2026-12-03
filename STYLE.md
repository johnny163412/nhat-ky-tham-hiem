# Cách kể chuyện cho Nhật Ký Thám Hiểm

Mẫu chính: [loạt "100 người ảnh hưởng nhất lịch sử" trên Tinh tế](https://tinhte.vn/thread/100-nguoi-anh-huong-nhat-lich-su-15-moses-nguoi-lap-phap-ma-khao-co-hoc-chua-tim-thay-dau-vet.4195233/) (bài Moses). Bài hay không nhờ tính từ, mà nhờ chi tiết thật, xếp đúng chỗ.

## Đọc thêm để học giọng kể

- Smithsonian Magazine, mục History: chuyện ít người biết, có nhân chứng, có con số.
- Atlas Obscura: một địa điểm, một chi tiết lạ, kể từ cảnh cụ thể.
- Damn Interesting: chuyện dài, kịch tính, mỗi đoạn kết bằng một câu hỏi kéo người đọc đi tiếp.
- The Public Domain Review: kể quanh một hiện vật, một bức ảnh hay một văn bản cũ.
- JSTOR Daily và History Today: cho thấy giới sử học đang tranh luận gì.
- Sách Việt: Đại Việt sử ký toàn thư, Việt Nam sử lược của Trần Trọng Kim, Hoàng Lê nhất thống chí. Dẫn đúng tên sách khi dùng.

## Khung một câu chuyện (khoảng 600 đến 1.000 chữ)

1. **Mở bằng một cảnh hoặc một mâu thuẫn**, không mở bằng định nghĩa. Một người, một ngày, một hành động. Câu thứ hai nói vì sao chuyện này đáng đọc.
2. **Ba đến năm mục có tiêu đề** (dòng bắt đầu bằng `## ` trong `story`). Mỗi mục trả lời một câu hỏi người đọc đang tò mò.
3. **Tách truyền thống và bằng chứng.** Luôn có một mục kiểu "Bằng chứng nói gì" hoặc "Sử sách chép gì". Viết rõ: "theo Herodotus", "Toàn thư chép", "chưa có nguồn đương thời nào".
4. **Chi tiết cụ thể thay cho tính từ.** Ngày tháng, con số, tên người, tên sách, số hiệu hiện vật. Không viết "vô cùng kinh hoàng", mà viết "khoảng 1.300 người chết trong một buổi chiều".
5. **Một chi tiết bất ngờ bên lề**, như chữ keren vừa là "sừng" vừa là "tia sáng" nên tượng Moses có sừng.
6. **Dư âm đến hôm nay.** Câu chuyện còn để lại gì: một từ, một bảo tàng, một bài hát, một cuộc tranh luận.
7. **Kết bằng một câu cân bằng**, không kết bằng câu cảm thán.

## Giọng văn

- Câu ngắn, khẳng định. Một ý một câu.
- Trung tính, không thần thánh hóa, không chế giễu. Có thể dí dỏm nhờ chính sự kiện.
- Không bịa lời thoại. Chỉ trích lời khi có nguồn, và ghi rõ ai nói.
- Con số không chắc thì ghi "khoảng" và ghi ai ước tính.
- Không dùng gạch ngang dài. Dùng dấu phẩy, dấu hai chấm hoặc tách câu.
- Ngày tháng viết đủ chữ: "ngày 14 tháng 7 năm 1518", không viết "14/7/1518".
- Dấu ngoặc kép thẳng `"`, không dùng ngoặc cong.
- Không viết "theo Wikipedia" trong bài. Nêu tên tác giả hoặc sử liệu thật và gắn chú thích.

## Dữ liệu

- `story`: các đoạn văn. Dòng bắt đầu bằng `## ` là tiêu đề mục. Đoạn đầu tiên luôn là văn xuôi (để có chữ cái lớn đầu bài).
- `sources`: danh sách `{"label", "url", "type"}`. `type` là `goc` (sử liệu gốc), `nghiencuu` (sách, bài nghiên cứu), `baochi` (báo chí, trang bảo tàng) hoặc `bachkhoa` (Wikipedia và bách khoa). Mỗi bài cần ít nhất 2 nguồn không phải bách khoa. Chỉ ghi nguồn đã mở được; `check_cards.py --links` sẽ kiểm tra. Chạy `python3 pin_sources.py` để thêm `archive` (bản Wikipedia đã đọc hoặc bản lưu Internet Archive) và `accessed`.
- Chú thích: `[n]` cuối câu, sau dấu chấm, trỏ tới nguồn thứ n. Gắn cho con số, ngày tháng, chi tiết còn tranh cãi, và chỉ khi nguồn đó thật sự nói điều ấy. Không gắn vào đoạn mở đầu, tiêu đề, hay bên trong lời trích.
- `primary` (nên có): `{text, by, date, from, url}`, đoạn trích 40 đến 150 chữ từ sử liệu gốc. Chỉ dùng bản dịch đã hết bản quyền, hoặc tự dịch từ văn bản gốc và ghi "Bản dịch của Nhật Ký Thám Hiểm".
- `claims`: 3 đến 5 nhận định chính, mỗi nhận định có `status` là `chac`, `truyenthong`, `truyenthuyet` hoặc `tranhcai`. `verdict` phải khớp với chúng.
- `debate` (chỉ khi giới sử học thật sự tranh luận): 2 hoặc 3 `{view, who, src}`, trình bày cân bằng.
- `museum`: nơi xem tận mắt hiện vật hoặc di tích, `{name, city, url}`.
- `life` (chỉ khi bài xoay quanh một hiện vật): `{object, text}`, 60 đến 140 chữ về những con người đã làm, dùng, mang, đọc, đánh mất hay tìm thấy hiện vật ấy. Mỗi chi tiết có chú thích `[n]` như thân bài. Không bịa người, tên hay cảnh.
- `qid`: mã Wikidata của bài và của từng nhân vật, do `wikidata_ids.py` ghi.
- `updated`: ngày kiểm tra lần cuối, `YYYY-MM-DD`. Sửa một lỗi sự kiện thì thêm `{date, text}` vào `corrections`, không xóa dấu vết.
- `images`: 2 đến 4 ảnh từ Wikimedia Commons, cộng tối đa 2 ảnh hiện vật từ kho mở của bảo tàng (Met, Rijksmuseum, Cleveland...) có `obj.url` dẫn tới trang hiện vật. Chú thích như bài mẫu: ảnh gì, ở đâu, năm nào, vì sao đáng nhìn (một câu cụ thể, không chỉ "Ảnh minh họa"). `credit` ghi vai trò ("Tranh:", "Ảnh:", "Hiện vật: ...; ảnh: ...", "Bản đồ:"), tác giả và giấy phép đúng như trang Commons. `alt` tả điều nhìn thấy, tối đa 15 chữ, không lặp chú thích. `color: true` khi màu là một phần của hiện vật. `auth` là `bansao`, `phucdung` hoặc `doisau` khi ảnh không phải bản gốc. `obj` ghi tên hiện vật, niên đại, chất liệu, nơi giữ, số hiệu. Ảnh thứ nhất đứng đầu bài, mỗi ảnh tiếp theo đứng dưới một tiêu đề `## `; ảnh còn dư thì ghi `at` (số thứ tự đoạn trong `story`, đếm từ 0, không phải đoạn 0 hay tiêu đề) để đặt ngay sau đoạn nó minh họa, nếu không có `at` thì ảnh dồn xuống cuối bài.
- `verdictNote`: một câu, nói rõ phần nào có thật, phần nào là truyền thuyết.
