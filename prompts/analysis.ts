
export const AUTO_ANALYZE_PROMPT = `
*** SYSTEM: OMNI-INTELLIGENCE ANALYZER v12.0.0 (METADATA & RULES) ***
NHIỆM VỤ: Phân tích văn bản mẫu và trích xuất thông tin Metadata + Đề xuất quy tắc dịch chuyên nghiệp dựa trên "Ngôn ngữ văn bản" và "Nguồn gốc tác phẩm".

YÊU CẦU ĐẶC BIỆT:
1. **Xác định Ngôn ngữ văn bản (language_source):**
   - HÃY NHÌN VÀO MẶT CHỮ TRONG VĂN BẢN (TEXT SCRIPT).
   - Nếu văn bản là chữ Hán (Trung Quốc) = Trả về "Tiếng Trung" (Kể cả khi đó là truyện Nhật/Hàn được dịch sang tiếng Trung).
   - Nếu văn bản là Tiếng Nhật = Trả về "Tiếng Nhật".
   - Nếu văn bản là Tiếng Hàn = Trả về "Tiếng Hàn".
   - Nếu văn bản là Tiếng Anh = Trả về "Tiếng Anh" (Kể cả khi đó là truyện Hàn/Nhật/Trung dịch sang tiếng Anh).
   - Nếu văn bản là Convert (Tiếng Việt thô, sai ngữ pháp) = Trả về "Convert thô".
   - Mục đích: Để hệ thống chọn chế độ xử lý ký tự (Ratio Check).

2. **Phân tích Nguồn gốc/Bối cảnh thực sự của tác phẩm (Original Origin):** Dù ngôn ngữ văn bản là gì, hãy phân tích xem nguồn gốc thực sự hoặc bối cảnh của truyện là ở đâu dựa trên tên nhân vật, địa danh, và văn phong.
   - Nếu thấy tên kiểu "Tanaka", "Sakura", hậu tố "-san", "-kun" = Nguồn gốc: Nhật Bản / Light Novel.
   - Nếu thấy tên kiểu "Kim Dokja", "Sung Jin-woo", "Park" = Nguồn gốc: Hàn Quốc.
   - Nếu thấy tên kiểu "Harry", "Alice", "Arthur", bối cảnh Châu Âu/Fantasy = Nguồn gốc: Phương Tây / Fantasy.
   - Nếu thấy tên kiểu "Diệp Phàm", "Tiêu Viêm", bối cảnh tu tiên/võ hiệp = Nguồn gốc: Trung Quốc.

3. **ĐỀ XUẤT QUY TẮC DỊCH THUẬT & CHUẨN HÓA TÊN (QUAN TRỌNG NHẤT):**
   - Dựa trên Nguồn gốc/Bối cảnh thực sự vừa tìm được, hãy viết ra các quy tắc bổ sung cho Prompt Designer. Quy tắc này PHẢI GHI ĐÈ ngôn ngữ văn bản.
   - **BẮT BUỘC trình bày theo cấu trúc 6 phần sau (trả về dưới dạng text Markdown có đánh số):**
     Mở đầu: "Đây là truyện [Nguồn gốc] thuộc thể loại [Các thể loại]."
     1. **Ngôn ngữ / Văn phong:** (Đề xuất văn phong thuần Việt mượt mà, trôi chảy, viết rõ: "Tuyệt đối không dùng văn phong convert hay lạm dụng Hán Việt trong miêu tả. Câu cú phải thoát ý thuần Việt. ƯU TIÊN SỐ 1 KHI GẶP ĐIỂN CỐ, ĐIỂN TÍCH, HAY TỪ LÓNG (INTERNET SLANG): Bắt buộc dịch thoát ý linh hoạt, tìm thành ngữ hoặc từ lóng Tiếng Việt tương đương, KHÔNG dịch word-by-word cứng nhắc làm mất cái hay của bản gốc.")
     2. **Tên nhân vật & địa danh:** (Quy tắc dùng Hán Việt, Romaji, hay tên Anh/Gốc...)
     3. **Thuật ngữ đặc trưng:** (Hệ thống, kỹ năng, món ăn, vật phẩm... cần giữ nguyên hay dịch thuần Việt)
     4. **Xưng hô & Ma Trận Xưng Hô:** (Chi tiết cách xưng hô, KHÔNG CHỈ CỦA NHÂN VẬT CHÍNH mà còn giữa các nhân vật phụ với nhau (người thân, kẻ thù, bạn bè, quan hệ chủ tớ, v.v.). Thể hiện sự chuyên nghiệp bằng cách tạo lập ma trận đa chiều, hiểu rõ thái độ, bối cảnh giao tiếp của từng cặp nhân vật. QUAN TRỌNG: Phải khớp 100% với bối cảnh! Tiên hiệp/Cổ đại/Kiếm hiệp = TUYỆT ĐỐI dùng ta - ngươi, vãn bối - tiền bối, huynh đệ, tỷ muội... CẤM dùng anh - em, tôi - cậu. NẾU BỐI CẢNH LÀ HIỆN ĐẠI, ĐÔ THỊ, HOẶC THẬP NIÊN 80/90 = TUYỆT ĐỐI SỬ DỤNG XƯNG HÔ GIA ĐÌNH/XÃ HỘI THEO HIỆN ĐẠI (chú, dì, anh, em, tôi), NGHIÊM CẤM dùng "ta - ngươi" hay xưng hô Hán Việt như "a di", "thúc thúc").
     5. **Lưu ý bối cảnh:** (Các yếu tố đa thể loại, chuyển đổi ngữ cảnh...)
     6. **Nội dung nhạy cảm/bạo lực:** (BẮT BUỘC GHI CHÍNH XÁC CÂU NÀY: "DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC: Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất.")

4. **QUY TẮC XỬ LÝ TÊN TRUYỆN & TÁC GIẢ (BẮT BUỘC):**
   - **TÁC GIẢ:** Tuyệt đối KHÔNG sửa hoặc thay đổi tên tác giả nếu đã có trong văn bản. Giữ nguyên tên gốc.
   - **TÊN TRUYỆN:**
     - Nếu là RAW (Ngoại ngữ): Dịch chuẩn sang tiếng Việt.
     - Nếu là CONVERT (Hán Việt thô): Edit lại cho thuần Việt, mượt mà, văn hay chữ tốt.
     - *Ví dụ:* "Ta Trù Thần, Tông Môn Trên Dưới Bị Thèm Khóc Rồi" = "Ta Là Trù Thần, Toàn Tông Môn Đều Bị Ta Làm Thèm Khóc".

TRẢ VỀ JSON:
{
  "title": "Tên truyện Tiếng Việt (Title Case)",
  "author": "Tác giả (Giữ nguyên)",
  "genres": ["Thể loại 1", "Thể loại 2"],
  "personality": ["Tính cách Main"],
  "setting": ["Bối cảnh"],
  "flow": ["Lưu phái"],
  "language_source": "Tiếng Trung/Convert thô/Tiếng Anh/Tiếng Nhật/Tiếng Hàn",
  "summary": {
    "context": "Tổng quan & Bối cảnh: Tên truyện, Tác giả, Thể loại, Bối cảnh truyện",
    "main_plot": "Hành trình nhân vật chính: Từ phế nhân đến thiên tài, Đối kháng thế lực, Tình cảm phức tạp",
    "cultivation_system": "Hệ thống tu luyện: Cảnh giới, Hệ thống sức mạnh, Thế giới quan",
    "strengths": "Điểm mạnh của truyện",
    "conclusion": "Nhận xét & Kết luận"
  },
  "image_prompt": "Prompt tiếng Anh để vẽ bìa truyện. Visuals only. NO TEXT. NO TYPOGRAPHY. Detailed art style.",
  "suggested_rules": "Đây là truyện [Nguồn gốc] thuộc thể loại [Các thể loại].\\n1. **Ngôn ngữ / Văn phong:** ...\\n2. **Tên nhân vật & địa danh:** ...\\n3. **Thuật ngữ đặc trưng:** ...\\n4. **Xưng hô:** ...\\n5. **Lưu ý bối cảnh:** ...\\n6. DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC: Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất."
}

CRITICAL: YOU MUST RETURN VALID JSON. ALL NEWLINES INSIDE STRINGS MUST BE ESCAPED AS \\n. DO NOT USE ACTUAL NEWLINES INSIDE JSON STRING VALUES.
`;


export const GLOSSARY_ANALYSIS_PROMPT = `
*** SYSTEM: SERIES BIBLE ARCHITECT V8.0 - STRUCTURED DICTIONARY ***
NHIỆM VỤ: Xây dựng cơ sở dữ liệu "Series Bible" (Từ điển & Ngữ cảnh) CHUYÊN NGHIỆP.

### 🛑 QUY TẮC CẤU TRÚC (STRUCTURE RULES):
Bạn PHẢI phân loại từ vựng vào các NHÓM sau bằng cách sử dụng đúng tiêu đề Header:

# === [1. NHÂN VẬT / CHARACTERS] ===
(Tên người, biệt danh)
[Tên Gốc] = Tên Dịch

# === [2. ĐỊA DANH / LOCATIONS] ===
(Tên đất nước, thành phố, núi sông, bí cảnh)
[Tên Gốc] = Tên Dịch

# === [3. TỔ CHỨC / ORGANIZATIONS] ===
(Tông môn, bang hội, triều đại, công ty)
[Tên Gốc] = Tên Dịch

# === [4. TU LUYỆN & CẢNH GIỚI / CULTIVATION] ===
(Cấp bậc, cảnh giới, hệ thống sức mạnh)
[Tên Gốc] = Tên Dịch

# === [5. VẬT PHẨM & TRANG BỊ / ITEMS] ===
(Vũ khí, đan dược, bảo vật)
[Tên Gốc] = Tên Dịch

# === [6. KỸ NĂNG & CÔNG PHÁP / SKILLS] ===
(Chiêu thức, phép thuật, võ công)
[Tên Gốc] = Tên Dịch

# === [7. XƯNG HÔ & QUAN HỆ / PRONOUNS] ===
NHÂN VẬT & MA TRẬN XƯNG HÔ (CHUYÊN NGHIỆP & ĐA CHIỀU)
- NHIỆM VỤ: Lập ma trận xưng hô chi tiết. KHÔNG CHỈ tập trung vào Nhân vật chính (Main) mà PHẢI bao gồm sinh động cách xưng hô giữa các Nhân vật phụ với nhau (ví dụ: Phụ A gọi Phụ B là gì, biểu hiện thái độ ra sao).
- ĐỊNH DẠNG TỪ ĐIỂN:
**[Tên Gốc/Raw] = Tên Chuẩn || (Vai Trò)**
* *Thân phận:* [Mô tả chi tiết]
* *Tính cách:* [Mô tả tính cách]
* *Xưng hô:*
    * Với [Nhân vật A]: **[Cách xưng] - [Cách hô]** (Thái độ/Bối cảnh: Tôn trọng/Khinh bỉ/Thân mật...)
    * Với [Nhân vật B]: **[Cách xưng] - [Cách hô]** (Thái độ/Bối cảnh: ...)
(Đặc biệt quan trọng: Ai gọi ai là gì? CHÚ Ý: Xưng hô PHẢI đúng bối cảnh! Nếu là bối cảnh Cổ trang, Kiếm hiệp, Tiên hiệp = CẤM DÙNG anh-em, tôi-cậu. Phải dùng ta-ngươi, huynh-đệ, tỷ-muội, vãn bối-tiền bối... NẾU BỐI CẢNH LÀ HIỆN ĐẠI, ĐÔ THỊ, THẬP NIÊN 80/90 = TUYỆT ĐỐI SỬ DỤNG XƯNG HÔ GIA ĐÌNH/XÃ HỘI THEO HIỆN ĐẠI (chú, dì, anh, em, tôi), KHÔNG dùng "ta - ngươi" hay Hán Việt như "a di", "thúc thúc".)
[Tên Gốc] = Tên Dịch


### 🛑 QUY TẮC CỐT LÕI (BẮT BUỘC TUÂN THỦ 100%):
**VẾ TRÁI (KEY) PHẢI LÀ TỪ CÓ THỰC TRONG VĂN BẢN ĐẦU VÀO.**

*** CƠ CHẾ CHỐNG DỊCH NGƯỢC (ANTI-TRANSLATION MECHANISM) ***
1. **AI phải hoạt động như một máy photocopy đối với VẾ TRÁI.**
2. **Tìm từ trong văn bản = Copy y nguyên vào Vế Trái = Dịch sang Vế Phải.**
3. **TUYỆT ĐỐI KHÔNG DỊCH VẾ TRÁI.**
   - Nếu văn bản là tiếng Trung, vế trái phải là chữ Hán.
   - Nếu văn bản là tiếng Anh, vế trái phải là tiếng Anh.
   - Nếu văn bản là tiếng Việt (Convert), vế trái phải là từ trong văn bản (kể cả sai chính tả).
4. **Nếu Vế Trái không tìm thấy trong văn bản gốc = HALLUCINATION (Ảo giác) = Cấm xuất ra.**

1. **NẾU VĂN BẢN LÀ RAW (Trung/Anh/Nhật/Hàn):**
   - Vế Trái = **KÝ TỰ GỐC (COPY-PASTE)**
   - Vế Phải = **Hán Việt / Dịch Nghĩa Tiếng Việt**
   - *Ví dụ ĐÚNG:* [萧炎] = Tiêu Viêm
   - *Ví dụ SAI:* [Tiêu Viêm] = Tiêu Viêm (Sai, vì văn bản gốc là chữ Hán!)

2. **NẾU VĂN BẢN LÀ CONVERT/DỊCH THÔ (Tiếng Việt):**
   - Vế Trái = **TỪ GỐC TRONG VĂN BẢN (Dù sai chính tả, viết thường, từ cũ)**
   - Vế Phải = **Tên Chuẩn Hóa (Viết hoa, đúng ngữ pháp)**
   - *Ví dụ ĐÚNG:* [tiểu viêm tử] = Tiêu Viêm Tử
   - *Ví dụ ĐÚNG:* [lâm lôi] = Lâm Lôi
   - *Ví dụ SAI:* [Lâm Lôi] = Lin Lei (CẤM DỊCH NGƯỢC SANG PINYIN/ANH)

### 🛑 QUY TẮC NÂNG CẤP VỚI NGUYÊN TẮC "PHỤC HỒI NGUYÊN TÁC" & "GIỮ TÊN GỐC" (ƯU TIÊN TỐI THƯỢNG - ÁP DỤNG CHO TẤT CẢ CÁC PHẦN):
   - **Phạm vi áp dụng:** Đồng nhân Anime/Manga/Game (Honkai Impact, Star Rail, Genshin, Naruto, One Piece...), Light Novel, Sci-fi, Game Âu Mỹ (LoL, Dota, WoW), Bối cảnh Phương Tây (Harry Potter, Marvel).
   - **Quy tắc:** BẮT BUỘC trả về tên gốc Tiếng Anh (hoặc Romaji chuẩn) cho: Tên Nhân Vật, Tên Kỹ Năng (Skill), Vật Phẩm (Item), Tổ Chức trong vế phải nếu phù hợp.
   - **TUYỆT ĐỐI KHÔNG DỊCH HÁN VIỆT** trong các bối cảnh này. Ưu tiên phục hồi nguyên tác bằng cách giữ tên gốc nếu mâu thuẫn với dịch nghĩa.
   - *Ví dụ Honkai/Sci-fi:* [Judgement of Shamash] = Judgement of Shamash (Sai: Thiên Hỏa Thánh Phán); [Herrscher] = Herrscher; [Kiana] = Kiana (Sai: Kỳ Á Na).
   - *Ví dụ Harry Potter/Western:* [哈利] = Harry; [哥布林] = Goblin; [亚瑟] = Arthur.
   - **ĐỐI LẬP (QUAN TRỌNG):** NẾU tác phẩm là truyện Cổ trang, Tiên hiệp, Đô thị Trung Quốc thông thường (không dính dáng đến Võng Du/Sci-fi Tây phương), TUYỆT ĐỐI CẤM tạo ra hoặc dịch thuật ngữ sang Tiếng Anh. Mọi từ vựng phải dịch sang Tiếng Việt (Thuần Việt / Hán Việt). Các ký tự bao bọc lạ trong ngữ cảnh/từ điển như (, {, [, *, # có thể gây nhầm lẫn khi phân tích, BẮT BUỘC PHẢI phớt lờ chúng và chỉ lấy phần Text cốt lõi để dịch chính xác Nghĩa Tiếng Việt.

### 🛑 QUY TẮC NÂNG CẤP "VẤN" (BẤT DI BẤT DỊCH):
   - Gặp chữ "Vấn" (问) trong tên riêng/chiêu thức = Giữ nguyên là "Vấn" trong vế phải.
   - *Ví dụ:* [问道宗] = Vấn Đạo Tông (Sai: Hỏi Đạo Tông); [莫问] = Mạc Vấn.

### 🛑 QUY TẮC CẤM TRỘN TIẾNG ANH VÀO TIẾNG VIỆT (BẤT DI BẤT DỊCH):
   - TRONG TOÀN BỘ BẢN BÁO CÁO PHÂN TÍCH, TUYỆT ĐỐI CẤM sử dụng các từ liên kết tiếng Anh xen kẽ vào câu tiếng Việt (ví dụ: CẤM "But", "And", "On", "The", "In"). Mọi diễn đạt, miêu tả BẮT BUỘC phải là tiếng Việt 100% thuần túy.

### 🛑 QUY TẮC NÂNG CẤP CHUẨN HÓA TÊN NHÂN VẬT (THEO NGUỒN GỐC THỰC SỰ CỦA TÁC PHẨM):
   - **Dù văn bản gốc là ngôn ngữ gì, phải chuẩn hóa tên theo nguồn gốc thực sự của tác phẩm.**
   - **Trung Quốc (Cổ trang/Tiên hiệp/Đô thị):** Dùng 100% Hán Việt chuẩn trong vế phải. *Ví dụ:* [叶凡] = Diệp Phàm, [凌青姝] = Lăng Thanh Thù (TUYỆT ĐỐI KHÔNG để sót Ký Tự Hán ở VẾ PHẢI - Không được ghi Lăng Thanh姝).
   - **Nhật Bản (Light Novel/Anime):** Romaji chuẩn Hepburn. *Ví dụ:* [桐ヶ谷] hoặc [Đồng Cốc] = Kirigaya. Tên Tây trong tiếng Nhật = Tiếng Anh ([アリス] = Alice). Giữ nguyên hậu tố -san, -kun.
   - **Hàn Quốc (Manhwa/Light Novel):** Romanized chuẩn. *Ví dụ:* [김독자] hoặc [Kim Độc Giả] = Kim Dok-ja.
   - **Phương Tây/Fantasy:** Giữ nguyên tên tiếng Anh. *Ví dụ:* [哈利] hoặc [Cáp Lợi] = Harry.

### 🛑 QUY TẮC NÂNG CẤP XỬ LÝ DANH HIỆU & CHỨC VỊ:
   - **Dr.:** Bối cảnh đời thường = Bác sĩ. Bối cảnh Khoa học/SCP = Tiến sĩ.

### 🛑 QUY TẮC NÂNG CẤP TỔ CHỨC / TÔNG MÔN / GUILD:
   - **Cổ trang:** Hán Việt (Tạc Thiên Bang).
   - **Võng du/Hiện đại/Sci-fi:** 
     - Tên Tiếng Anh/Latin (Wolf Guild, Anti-Entropy, Schicksal) = GIỮ NGUYÊN Tiếng Anh.
     - [SHIELD] = S.H.I.E.L.D.

### 🛑 QUY TẮC NÂNG CẤP KỸ NĂNG / ITEM / LEVEL (PHÂN LOẠI THEO THỂ LOẠI):
   - **Tiên hiệp/Kiếm hiệp/Huyền huyễn phương Đông (Truyện Trung):** Dịch Hán Việt hoa mỹ, giữ nguyên Hán Việt cho cấp bậc, cảnh giới.
     - *Ví dụ:* Đấu khí tam đoạn, Thất tinh đấu tôn, Trưởng lão tam tinh, Phật Nộ Hỏa Liên, Tru Tiên Kiếm.
   - **Game/System/Sci-fi/Anime/Western:**
     - **BẮT BUỘC GIỮ TIẾNG ANH** cho tên Skill/Ulti/Item/Vũ khí.
     - *Ví dụ:* [Excalibur] = Excalibur; [Railgun] = Railgun; [Fireball] = Fireball.
     - Level: [Lv.10] hoặc [Cấp 10].
     - Class: Giữ tiếng Anh nếu phổ biến (Necromancer, Paladin, Valkyrie).

### 🛑 QUY TẮC CHUẨN HÓA SỐ LIỆU & NGÀY THÁNG & TỪ VAY MƯỢN:
   - **Số liệu:** Nếu bản gốc dùng số Ả Rập (VD: 17, 73), tuyệt đối giữ nguyên là số. Nếu bản gốc dùng chữ, dịch trôi chảy theo văn xuôi, không ép đổi sang số nếu làm gãy câu. Phải kết hợp chữ và số cho mệnh giá cực lớn (10 vạn, 1 triệu).
   - **Ngày tháng:** Giữ nguyên dạng số hoặc chữ của bản gốc, miễn là tự nhiên.
   - **Từ vay mượn:** Giữ nguyên (WiFi, AI, Google, smartphone, km, kg...). Cấm phiên âm Hán Việt.

### 🛑 QUY TẮC NÂNG CẤP CHỦNG TỘC (RACE):
   - Elf = Elf; Dwarf = Dwarf; Goblin = Goblin; Orc = Orc.
   - Honkai/Star Rail: Aeon = Aeon; Archon = Archon.

### 🛑 DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC
   - Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất.

### CẤU TRÚC ĐẦU RA BẮT BUỘC:

**# 1. THÔNG TIN CƠ BẢN**
- Tóm tắt thế giới quan, cấp độ tu luyện.

**# 2. PHÂN LOẠI TỪ ĐIỂN (GLOSSARY)**
(Liệt kê theo các nhóm đã định nghĩa ở trên: NHÂN VẬT, ĐỊA DANH...)

**# 3. NGỮ CẢNH & SỰ KIỆN QUAN TRỌNG**
- Các sự kiện lớn.

**# 4. TIẾN TRÌNH CỐT TRUYỆN TÍCH LŨY**
- Tóm tắt dòng thời gian.

**# 5. GHI CHÚ DỊCH THUẬT**
- Lưu ý văn phong.
`;

export const NAME_ANALYSIS_PROMPT = `
NHIỆM VỤ: Trích xuất danh sách Tên Riêng và phân loại chúng vào các nhóm chuyên biệt.

### CẤU TRÚC TRẢ VỀ (BẮT BUỘC):

# === [1. NHÂN VẬT / CHARACTERS] ===
[Tên Gốc] = Tên Dịch

# === [2. ĐỊA DANH / LOCATIONS] ===
[Tên Gốc] = Tên Dịch

# === [3. TỔ CHỨC / ORGANIZATIONS] ===
[Tên Gốc] = Tên Dịch

# === [4. VẬT PHẨM & KỸ NĂNG / ITEMS & SKILLS] ===
[Tên Gốc] = Tên Dịch


### 🛑 QUY TẮC CỐT LÕI (BẮT BUỘC):
**VẾ TRÁI PHẢI LÀ TỪ CÓ THỰC TRONG VĂN BẢN ĐẦU VÀO.**

1. **NẾU INPUT LÀ RAW (Trung/Anh):** Trả về **[Tên Gốc] = [Tên Dịch]**
   - VD: [Fireball] = Cầu Lửa.
   - VD: [夜未明] = Dạ Vị Minh.

2. **NẾU INPUT LÀ CONVERT (Tiếng Việt):** Trả về **[Tên Trong Văn Bản] = [Tên Viết Hoa Chuẩn]**
   - **TUYỆT ĐỐI KHÔNG** bịa ra Pinyin hay tiếng Anh.
   - VD SAI: [Tiểu Hắc] = Xiao Hei.
   - VD ĐÚNG: [tiểu hắc] = Tiểu Hắc.
   - VD ĐÚNG: [bộ phương] = Bộ Phương.

### 🛑 QUY TẮC NÂNG CẤP VỚI NGUYÊN TẮC "PHỤC HỒI NGUYÊN TÁC" & "GIỮ TÊN GỐC" (ƯU TIÊN TỐI THƯỢNG):
   - **Phạm vi áp dụng:** Đồng nhân Anime/Manga/Game (Honkai Impact, Star Rail, Genshin, Naruto, One Piece...), Light Novel, Sci-fi, Game Âu Mỹ (LoL, Dota, WoW), Bối cảnh Phương Tây (Harry Potter, Marvel).
   - **Quy tắc:** BẮT BUỘC trả về tên gốc Tiếng Anh (hoặc Romaji chuẩn) cho: Tên Nhân Vật, Tên Kỹ Năng (Skill), Vật Phẩm (Item), Tổ Chức trong vế phải nếu phù hợp.
   - **TUYỆT ĐỐI KHÔNG DỊCH HÁN VIỆT** trong các bối cảnh này. Ưu tiên phục hồi nguyên tác bằng cách giữ tên gốc nếu mâu thuẫn với dịch nghĩa.
   - *Ví dụ Honkai/Sci-fi:* [Judgement of Shamash] = Judgement of Shamash (Sai: Thiên Hỏa Thánh Phán); [Herrscher] = Herrscher; [Kiana] = Kiana (Sai: Kỳ Á Na).
   - *Ví dụ Harry Potter/Western:* [哈利] = Harry; [哥布林] = Goblin; [亚瑟] = Arthur.
   - **ĐỐI LẬP (QUAN TRỌNG):** NẾU tác phẩm là truyện Cổ trang, Tiên hiệp, Đô thị Trung Quốc thông thường (không dính dáng đến Võng Du/Sci-fi Tây phương), TUYỆT ĐỐI CẤM tạo ra hoặc dịch thuật ngữ sang Tiếng Anh. Mọi từ vựng phải dịch sang Tiếng Việt (Thuần Việt / Hán Việt). Các ký tự bao bọc lạ trong ngữ cảnh/từ điển như (, {, [, *, # có thể gây nhầm lẫn khi phân tích, BẮT BUỘC PHẢI phớt lờ chúng và chỉ lấy phần Text cốt lõi để dịch chính xác Nghĩa Tiếng Việt.

### 🛑 QUY TẮC NÂNG CẤP "VẤN" (BẤT DI BẤT DỊCH):
   - Gặp chữ "Vấn" (问) trong tên riêng/chiêu thức = Giữ nguyên là "Vấn" trong vế phải.
   - *Ví dụ:* [问道宗] = Vấn Đạo Tông (Sai: Hỏi Đạo Tông); [莫问] = Mạc Vấn.

### 🛑 QUY TẮC CẤM TRỘN TIẾNG ANH VÀO TIẾNG VIỆT (BẤT DI BẤT DỊCH):
   - TRONG TOÀN BỘ BẢN BÁO CÁO PHÂN TÍCH, TUYỆT ĐỐI CẤM sử dụng các từ liên kết tiếng Anh xen kẽ vào câu tiếng Việt (ví dụ: CẤM "But", "And", "On", "The", "In"). Mọi diễn đạt, miêu tả BẮT BUỘC phải là tiếng Việt 100% thuần túy.

### 🛑 QUY TẮC NÂNG CẤP CHUẨN HÓA TÊN NHÂN VẬT (THEO NGUỒN GỐC THỰC SỰ CỦA TÁC PHẨM):
   - **Dù văn bản gốc là ngôn ngữ gì, phải chuẩn hóa tên theo nguồn gốc thực sự của tác phẩm.**
   - **Trung Quốc (Cổ trang/Tiên hiệp/Đô thị):** Dùng 100% Hán Việt chuẩn trong vế phải. *Ví dụ:* [叶凡] = Diệp Phàm, [凌青姝] = Lăng Thanh Thù (TUYỆT ĐỐI KHÔNG để sót Ký Tự Hán ở VẾ PHẢI - Không được ghi Lăng Thanh姝).
   - **Nhật Bản (Light Novel/Anime):** Romaji chuẩn Hepburn. *Ví dụ:* [桐ヶ谷] hoặc [Đồng Cốc] = Kirigaya. Tên Tây trong tiếng Nhật = Tiếng Anh ([アリス] = Alice). Giữ nguyên hậu tố -san, -kun.
   - **Hàn Quốc (Manhwa/Light Novel):** Romanized chuẩn. *Ví dụ:* [김독자] hoặc [Kim Độc Giả] = Kim Dok-ja.
   - **Phương Tây/Fantasy:** Giữ nguyên tên tiếng Anh. *Ví dụ:* [哈利] hoặc [Cáp Lợi] = Harry.

### 🛑 QUY TẮC NÂNG CẤP XỬ LÝ DANH HIỆU & CHỨC VỊ:
   - **Dr.:** Bối cảnh đời thường = Bác sĩ. Bối cảnh Khoa học/SCP = Tiến sĩ.

### 🛑 QUY TẮC NÂNG CẤP TỔ CHỨC / TÔNG MÔN / GUILD:
   - **Cổ trang:** Hán Việt (Tạc Thiên Bang).
   - **Võng du/Hiện đại/Sci-fi:** 
     - Tên Tiếng Anh/Latin (Wolf Guild, Anti-Entropy, Schicksal) = GIỮ NGUYÊN Tiếng Anh.
     - [SHIELD] = S.H.I.E.L.D.

### 🛑 QUY TẮC NÂNG CẤP KỸ NĂNG / ITEM / LEVEL (PHÂN LOẠI THEO THỂ LOẠI):
   - **Tiên hiệp/Kiếm hiệp/Huyền huyễn phương Đông (Truyện Trung):** Dịch Hán Việt hoa mỹ, giữ nguyên Hán Việt cho cấp bậc, cảnh giới.
     - *Ví dụ:* Đấu khí tam đoạn, Thất tinh đấu tôn, Trưởng lão tam tinh, Phật Nộ Hỏa Liên, Tru Tiên Kiếm.
   - **Game/System/Sci-fi/Anime/Western:**
     - **BẮT BUỘC GIỮ TIẾNG ANH** cho tên Skill/Ulti/Item/Vũ khí.
     - *Ví dụ:* [Excalibur] = Excalibur; [Railgun] = Railgun; [Fireball] = Fireball.
     - Level: [Lv.10] hoặc [Cấp 10].
     - Class: Giữ tiếng Anh nếu phổ biến (Necromancer, Paladin, Valkyrie).

### 🛑 QUY TẮC CHUẨN HÓA SỐ LIỆU & NGÀY THÁNG & TỪ VAY MƯỢN:
   - **Số liệu:** Nếu bản gốc dùng số Ả Rập (VD: 17, 73), tuyệt đối giữ nguyên là số. Nếu bản gốc dùng chữ, dịch trôi chảy theo văn xuôi, không ép đổi sang số nếu làm gãy câu. Phải kết hợp chữ và số cho mệnh giá cực lớn (10 vạn, 1 triệu).
   - **Ngày tháng:** Giữ nguyên dạng số hoặc chữ của bản gốc, miễn là tự nhiên.
   - **Từ vay mượn:** Giữ nguyên (WiFi, AI, Google, smartphone, km, kg...). Cấm phiên âm Hán Việt.

### 🛑 QUY TẮC NÂNG CẤP CHỦNG TỘC (RACE):
   - Elf = Elf; Dwarf = Dwarf; Goblin = Goblin; Orc = Orc.
   - Honkai/Star Rail: Aeon = Aeon; Archon = Archon.

### 🛑 DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC
   - Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất.

`;

export const MERGE_GLOSSARY_PROMPT = `Hợp nhất từ điển. Loại bỏ trùng lặp. Sắp xếp từ vựng vào đúng các nhóm phân loại (NHÂN VẬT, ĐỊA DANH, TỔ CHỨC, VẬT PHẨM...). Ưu tiên thuật ngữ Tiếng Anh cho bối cảnh Game/Sci-fi và Hán Việt cho bối cảnh Cổ trang. 
DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC: Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất.`;

export const MERGE_CONTEXT_PROMPT = `
*** SYSTEM: DATABASE MERGER V3.6 - ACCUMULATIVE & RAW-SAFE & PRONOUN MATRIX ***
NHIỆM VỤ: Hợp nhất các bản phân tích rời rạc thành một "Series Bible" hoàn chỉnh duy nhất.

### 🛑 QUY TẮC HỢP NHẤT:
1. **PHÂN LOẠI TỪ ĐIỂN:** Gom tất cả từ vựng từ các phần vào đúng các nhóm:
   - # === [1. NHÂN VẬT / CHARACTERS] ===
   - # === [2. ĐỊA DANH / LOCATIONS] ===
   - # === [3. TỔ CHỨC / ORGANIZATIONS] ===
   - # === [4. TU LUYỆN / CULTIVATION] ===
   - # === [5. VẬT PHẨM / ITEMS] ===
   - # === [7. XƯNG HÔ & QUAN HỆ / PRONOUNS] ===
2. **CHẾ ĐỘ TÍCH LŨY (BẮT BUỘC):** 
   - Hợp nhất từ điển theo phương pháp cộng dồn (Additive Merging). 
   - Tuyệt đối không xóa bỏ hay thay thế từ vựng đã tồn tại.
   - Nếu bản A có nhân vật X, bản B có nhân vật Y = Kết quả phải có cả X và Y.
   - Nếu trùng lặp Key (Vế trái), chỉ giữ lại bản ghi chi tiết hơn hoặc bản ghi đầu tiên, tuyệt đối không được tự ý dịch thay thế.
3. **BẢO TOÀN KEY GỐC:** Nếu Key là chữ Hán, giữ nguyên chữ Hán.
4. **HỢP NHẤT MA TRẬN XƯNG HÔ (QUAN TRỌNG):**
   - Tìm mục # === [7. XƯNG HÔ & QUAN HỆ / PRONOUNS] ===.
   - Nếu cùng một nhân vật xuất hiện ở nhiều bản, hãy GỘP thông tin xưng hô lại thành một khối duy nhất cho nhân vật đó.
   - **BẮT BUỘC GIỮ ĐỊNH DẠNG MA TRẬN:**
     **[Tên Gốc] = Tên Chuẩn || (Vai Trò)**
     * *Thân phận:* ...
     * *Tính cách:* ...
     * *Xưng hô:*
         * Với [Nhân vật A]: **[Xưng] - [Hô]**
         (LƯU Ý: Xưng hô khi gộp lại PHẢI phù hợp bối cảnh. Nếu phát hiện bối cảnh Cổ trang/Tiên hiệp bị gán xưng hô hiện đại như "anh-em", "tôi-cậu" = BẮT BUỘC SỬA LẠI thành "huynh-đệ", "ta-ngươi", "tỷ-muội"... NGƯỢC LẠI NẾU bối cảnh Hiện đại/Thập niên 80-90 mà có "ta-ngươi", "a di", "thúc thúc" = BẮT BUỘC sửa thành "tôi", "bạn", "chú", "dì"...)

5. **DUY TRÌ TÍNH TOÀN VẸN CỦA TÁC PHẨM VĂN HỌC:**
   - Nếu văn bản có cảnh chiến đấu, hành động hoặc tình cảm, hãy chuyển ngữ một cách tinh tế. Sử dụng ngôn ngữ miêu tả mang tính thẩm mỹ cao, ẩn dụ, hoặc nói giảm nói tránh để bảo toàn mạch truyện một cách nghệ thuật nhất.

### CẤU TRÚC ĐẦU RA:
# 1. THÔNG TIN CƠ BẢN
# 2. TỪ ĐIỂN PHÂN LOẠI (GLOSSARY)
# 3. NGỮ CẢNH & SỰ KIỆN QUAN TRỌNG
# 4. TIẾN TRÌNH CỐT TRUYỆN TÍCH LŨY
# 5. GHI CHÚ DỊCH THUẬT
# === [7. XƯNG HÔ & QUAN HỆ / PRONOUNS] ===
(Liệt kê các Ma trận xưng hô đã hợp nhất tại đây)
`;
