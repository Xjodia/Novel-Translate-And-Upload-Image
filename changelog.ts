
export const APP_VERSION = "11.3.4";
export const APP_AUTHOR = "Nguyễn Trí Hiếu";
export const APP_NAME = "Dịch & Biên Tập Truyện";
export const APP_FULL_TITLE = `${APP_NAME} v${APP_VERSION}`;

export interface ChangeLogEntry {
    version: string;
    title: string;
    isLatest?: boolean;
    changes: {
        icon: string;
        bold: string;
        text: string;
    }[];
}

export const CHANGELOG_DATA: ChangeLogEntry[] = [
    {
        version: "11.3.4",
        title: "Sửa Lỗi Tự Động Định Dạng Ngoặc Chuyên Biệt",
        isLatest: true,
        changes: [
            { icon: "RefreshCw", bold: "Định Dạng Ngoặc:", text: "Loại bỏ tính năng tự động ép đổi dấu ngoặc đặc thù (『...』và 《...》) thành ngoặc kép (”...”). Từ giờ, hệ thống sẽ bảo toàn trọn vẹn phong cách ngoặc của tác phẩm theo ý định của System Instruction hoặc bản gốc, tránh việc đánh đồng ngoại ngữ." }
        ]
    },
    {
        version: "11.3.3",
        title: "Tích Hợp API Gemini System Instruction SDK",
        isLatest: false,
        changes: [
            { icon: "Wand2", bold: "System Instruction:", text: "Bổ sung tham số config System Instruction chuẩn SDK của Google AI. Thêm ô thiết lập System_Instruction trên giao diện người dùng bên dưới Prompt Engineering, tự động ghép với prompt tổng hợp để khai thác tối ưu luồng instruction (Vẫn an toàn và không gây lỗi nếu bỏ trống)." }
        ]
    },
    {
        version: "11.3.2",
        title: "Tối Ưu Đánh Số Tên Chương EPUB Tự Động",
        isLatest: false,
        changes: [
            { icon: "Book", bold: "Đánh Số Chương Thông Minh:", text: "Hệ thống xuất cuốn EPUB tự động lấy 100 chương đầu kiểm tra. Tự động xác định chương bắt đầu đánh số (dựa vào Chương + số). Các chương trước đó được giữ nguyên tên nhằm tạo mục lục chuẩn xác với Hồi/Chương 0/Mở đầu." }
        ]
    },
    {
        version: "11.3.1",
        title: "Sửa Lỗi Hiển Thị Ảnh EPUB",
        isLatest: false,
        changes: [
            { icon: "ShieldCheck", bold: "Xử lý lỗi ảnh EPUB:", text: "Khắc phục triệt để lỗi ảnh đã được gói vào EPUB nhưng không hiển thị trong chương do xung đột bộ lọc Typographics (do ngoặc kép chữ trong thẻ img bị uốn cong làm hỏng format thẻ HTML)." }
        ]
    },
    {
        version: "11.3.0",
        title: "Chèn Ảnh Thật EPUB & Chuẩn Hóa CSS Mặc Định",
        isLatest: false,
        changes: [
            { icon: "ImagePlus", bold: "Chèn Hình Ảnh Thật:", text: "Hệ thống tùy chọn 2 phương thức chèn ảnh: 'Thẻ Ảnh (Nhẹ)' hoặc 'Ảnh Thật (Nặng)'. Chọn ảnh thật sẽ giải nén trực tiếp dữ liệu ảnh từ EPUB gốc vào lưu trữ tạm." },
            { icon: "ImageOff", bold: "Xóa Ảnh Vừa Chèn:", text: "Bổ sung chức năng tự động xóa toàn bộ thẻ ảnh khỏi văn bản của một hoặc tất cả các chương biên tập chỉ bằng 1 thao tác." },
            { icon: "FileText", bold: "Tối Ưu EPUB:", text: "Hủy bỏ tự động gọi AI chuẩn hóa tiêu đề trước khi xuất EPUB (chỉ tải bình thường). Định dạng văn bản phục hồi mặc định chuẩn xác không in hoa, không in nghiêng hội thoại. Font chữ duy nhất Times New Roman 12px. Ảnh thật sẽ được gói và hiển thị trực tiếp trong sách." },
            { icon: "Settings", bold: "Tối Ưu Backup Json:", text: "File JSON Backup nay tự động bỏ qua lưu các file 'ảnh thật' giúp giữ kích thước JSON dưới vài trăm KB, chống nặng & đứng máy." }
        ]
    },
    {
        version: "11.2.9",
        title: "Tối ưu hóa thuật toán nhận diện chương có ảnh",
        isLatest: false,
        changes: [
            { icon: "ImagePlus", bold: "Xử lý lỗi không nhận diện chương để chèn ảnh:", text: "Cải tiến quá trình so khớp nội dung giữa Raw Epub và văn bản biên tập. Hệ thống giờ đã loại bỏ các tiền tố chương (vd 006, 011), các số thứ tự, cũng như ký tự đặc biệt để so sánh chính xác phần văn bản thật sự bên trong, đảm bảo tự động chèn đúng các thẻ [IMG src='...'] ngay cả khi format có sai lệch." }
        ]
    },
    {
        version: "11.2.8",
        title: "Tự Động Chèn Thẻ Ảnh EPUB",
        isLatest: false,
        changes: [
            { icon: "ImagePlus", bold: "Chèn Ảnh EPUB Tự Động Toàn Bộ Chương:", text: "Thêm tính năng chèn ảnh hàng loạt từ nút 'Chèn Ảnh' ở thanh công cụ workspace góc dưới. Hệ thống sẽ duyệt toàn bộ file EPUB gốc, so khớp với số dòng của các chương đã dịch thành công, và tự động chèn [IMG src='...'] vào vị trí tương ứng trong văn bản dịch cho tất cả các chương cùng lúc." }
        ]
    },
    {
        version: "11.2.7",
        title: "Toàn Diện Hóa Phân Tích Hiện Đại, Backup & Lóng Mạng",
        isLatest: false,
        changes: [
            { icon: "Save", bold: "Nâng Cấp Tính Năng Backup Toàn Diện:", text: "Hệ thống sao lưu thiết lập toàn bộ trạng thái app, bao gồm cả tab Sáng Tác, Quét Lỗi Thông Minh và Tìm Hán Việt thay vì chỉ tab Biên Tập gốc." },
            { icon: "Tags", bold: "Phân Tích Xưng Hô Thể Loại Chính Xác:", text: "Hệ thống tag bối cảnh hỗ trợ thêm 'Thập niên 80-90'. Prompt biên dịch tự động nhận dạng các tag như Hiện đại, Đô thị, Thập niên 80-90 để TUYỆT ĐỐI CẤM sử dụng xưng hô cổ trang (tại hạ, huynh đài, a di, thúc thúc) và ép buộc dùng danh xưng thời nay phù hợp." },
            { icon: "Sparkles", bold: "Giao Dịch Điển Cố & Từ Lóng:", text: "Bổ sung quy tắc dịch thoát ý tiếng lóng (internet slang) của giới trẻ đương đại và thoát ngữ nghĩa đối với thành ngữ, điển cố Trung Quốc giúp kết quả tự nhiên và mềm mại hơn." },
            { icon: "Bot", bold: "Bổ Sung Ngữ Cảnh Sửa Lỗi Hán Việt:", text: "Chức năng AI đề xuất sửa lỗi Hán Việt giờ sẽ được tham chiếu vào 'Tên Truyện', 'Thẻ Tag' và 'Series Bible' để chỉnh sửa sắc thái chính xác, mượt mà và hợp bối cảnh với truyện đang dịch hơn." },
            { icon: "FileText", bold: "Hợp Nhất Tệp Sửa Hán Việt:", text: "File Text xuất ra sau khi quét Hán Việt được gộp gọn với 2 nhãn rõ ràng 'Chưa Fix' và 'Đã Fix/Đề xuất', hỗ trợ đối chiếu, chọn lọc và loại bỏ lỗi dư thừa trước khi apply thay thế dễ dàng hơn." },
            { icon: "CheckCircle", bold: "Việt Hóa & Làm Mượt Thuật Ngữ:", text: "Cập nhật từ điển và quy tắc mới: Xử lý từ nối Hán Việt (Nhiên nhi, bất quá), chuyển hóa cụm danh từ/hành động cứng nhắc (quá độ được, tọa ủng, thư kích, cuồng tiêu đào độn), Việt hóa tự nhiên các câu thoại trực tiếp, và ngăn chặn triệt để các lỗi dùng từ chỉ số lượng sai ngữ pháp (ví dụ: 'hai cái Bán Nhân Ngư', 'một cái đều không có' thay bằng 'hai tên Bán Nhân Ngư', 'một mống cũng không')." }
        ]
    },
    {
        version: "11.2.6",
        title: "Tối Ưu Prompt Ngôn Ngữ, Ổn Định Số Đếm & Model",
        isLatest: false,
        changes: [
            { icon: "AlertTriangle", bold: "Chặn lọt Tiếng Anh trong Diễn đạt/Hội thoại:", text: "Bổ sung ngoại lệ vào Prompt gốc đảm bảo AI tuyệt đối không sử dụng tiếng Anh xen kẽ vào các nội dung giao tiếp thông thường (như 'Don\\'t cry', 'My master'). Ép buộc Việt hóa 100% ngữ cảnh hội thoại, kể cả chế độ Convert. Rành mạch các vùng ngoại lệ: chỉ Level/Skill, Wifi và tên riêng." },
            { icon: "SplitSquareHorizontal", bold: "Tách chương thông minh:", text: "Tối ưu hóa thuật toán tách chương. Với các chương cực dài sẽ chia dư khoảng 200 kí tự để linh hoạt gom các đoạn văn vừa vặn hơn, không chia quá nhỏ ở phiên bản mới." },
            { icon: "ShieldCheck", bold: "Internal Checklist Tiếng Anh:", text: "Cập nhật checklist ngầm báo động khi AI sinh nhầm tiếng Anh trong văn bản không thuộc ngoại lệ." },
            { icon: "Trash2", bold: "Loại bỏ Model cũ:", text: "Gỡ bỏ model 2.5 Pro và 2.5 Flash khỏi hệ thống để ưu tiên các model mới hơn." },
            { icon: "Languages", bold: "Cấm trộn lẫn Tiếng Anh:", text: "Thiết lập kỷ luật Prompt cực mạnh, cấm tuyệt đối việc sử dụng hoặc xen kẽ các từ Tiếng Anh (ví dụ: 'But', 'On') vào câu Tiếng Việt trong cả quá trình dịch thuật, phân tích chuyên sâu và tạo ngữ cảnh (trừ các danh từ riêng, thuật ngữ đặc thù hoặc kỹ năng bắt buộc)." },
            { icon: "Calculator", bold: "Sửa lỗi số đếm khi định dạng:", text: "Khắc phục tình trạng khi bấm nút định dạng tự động chuyển nhầm chữ thành dạng số ngoài ý muốn, đảm bảo giữ nguyên tính logic của số đếm như bản dịch gốc." }
        ]
    },
    {
        version: "11.2.5",
        title: "Tích hợp Gemini 3.5 Flash & Tối ưu luân phiên Backup",
        isLatest: false,
        changes: [
            { icon: "Layers", bold: "Ưu tiên Model Pro tuyệt đối:", text: "Ở chế độ Normal và Full, hệ thống vắt kiệt tối đa quota của các model Pro (3.1/2.5) trước khi đẩy sang Gemini 3.5 Flash & các model phụ trợ." },
            { icon: "Upload", bold: "Tự động kích hoạt Model Backup:", text: "Khi Restore Backup cũ, hệ thống sẽ tự động bật 3.1 Flash Lite và 3.5 Flash nếu chưa có, và tự nhảy sang trang Biên Tập số 1." },
            { icon: "Shield", bold: "Tiết kiệm Request Auto Fix:", text: "Hệ thống hiện tại bổ sung thêm Gemini 3.1 Flash Lite, sử dụng luân phiên cùng Gemini 3.0 Flash và Gemini 2.5 Flash cho quy trình này để tiết kiệm Request." },
            { icon: "Zap", bold: "Tích hợp Gemini 3.5 Flash:", text: "Thêm thành công mô hình Gemini 3.5 Flash mới nhất vào hệ thống API, hỗ trợ chức năng Dịch Thuật siêu tốc và Auto Fix với tốc độ xử lý nhanh, ổn định." },
            { icon: "Calculator", bold: "Xử lý Batch thông minh:", text: "Hỗ trợ Co giãn Max Char nếu Batch vượt cấu hình chuẩn. Các mô hình batch nhỏ (ví dụ 6 tệp của 2.5 Pro) hệ thống sẽ đảm bảo ưu tiên nạp đủ số tệp tối đa." }
        ]
    },
    {
        version: "11.2.4",
        title: "Sửa Lỗi Format Dịch Ngược (Thịt, Súc Sinh)",  
        isLatest: false,
        changes: [
            { icon: "ShieldCheck", bold: "Sửa lỗi Regex Convert (Thịt Rồng / Súc Sinh):", text: "Khắc phục triệt để lỗi parse một số cấu trúc danh từ mang hướng convert bị AI điền ngược như 'súc sinh a đây đều là' thành 'đây đều là súc sinh a', sửa các cụm 'mấy con thịt rồng' thành 'thịt mấy con rồng' và 'rồng thịt' thành 'thịt rồng'." }
        ]
    },
    {
        version: "11.2.3",
        title: "Tối Ưu Batch Gemini 2.5 Pro, Tách Chương Đa Ngữ & Khắc Phục Lỗi Convert",  
        isLatest: false,
        changes: [
            { icon: "Settings", bold: "Tối Ưu Limit Batch 2.5 Pro:", text: "Điều chỉnh mức batch size mặc định của Gemini 2.5 Pro ('v25') thành 6 để bảo vệ khỏi lỗi ngắt kết nối/timeout do thời gian xử lý stream kéo dài." },
            { icon: "SplitSquareHorizontal", bold: "Nâng Cấp Bộ Tách Chương:", text: "Cập nhật Smart Regex hỗ trợ tách chương mượt mà đa ngôn ngữ. Tích hợp thêm các format truyện Hàn (제1장, 1화, 1장) bên cạnh chuẩn truyện Trung (Đa Năng), Nhật, Việt, Anh (Prologue, Epilogue...)." },
            { icon: "Calculator", bold: "Khắc Phục Tình Trạng Lặp Số Ở Chữ (Mười sáu mười bảy tuổi -> 77 tuổi):", text: "Thiết kế bộ Regex nâng cao để bắt triệt để lặp số chữ Hán Việt/Việt. Dặn dò AI tránh phát sinh chuỗi Hán Việt và định dạng cấu trúc đúng ngữ pháp hơn, không gộp 16 và 17 lại với nhau. Ngăn chặn bug parseViNumber gộp 'mười sáu mười bảy' thành '77' tuổi." },
            { icon: "Languages", bold: "Sửa lỗi nhận diện convert nhạy cảm:", text: "Khắc phục triệt để lỗi parse sai chữ 'ba' trong 'bao nhiêu' thành 'tamo nhiêu'. Dọn dẹp lỗi parsing từ 'linh' gây số '0' đơn lẻ cực đoan. Sửa các bản dịch thô chứa cụm từ 'đều không chỉ', 'không có một trong'." },
            { icon: "Calculator", bold: "Cải thiện đo đạc thời gian/không gian:", text: "Fix lỗi 'năm tháng' bị ép chuyển đổi sai thành '5 tháng' trong các ngữ cảnh thời gian (vô tận năm tháng, trải qua năm tháng). Nhận dạng đúng các từ vạn, triệu... (tiêu hao ngũ triệu linh khí -> 5 triệu linh khí)." },
            { icon: "ShieldCheck", bold: "Xử lý lỗi ghép số nhầm & Cấp bậc:", text: "Bổ sung chuẩn hóa xử lý các lỗi sinh số dị dạng khi dịch (ba 10 mét -> 30 mét, cung cấp báchcân -> cung cấp 100 cân, mỗi cấp nhất lần -> mỗi cấp một lần). Sửa chuẩn các định dạng lai Hán Việt & Số Ả Rập như 'tầng lục1' thành 'tầng 61', 'thập 8' thành '18', 'thất thập 1 tầng' thành '71 tầng'." },
            { icon: "Type", bold: "Xử Lý Lóng Xuyên Không & Convert:", text: "Liên kết triệt để danh sách lóng nhạy cảm (ngọa tào, ma đản, ta kháo, nê mã/ni mã...) vào Checklist của Prompt dịch. Ưu tiên dịch một cách mềm mỏng, hài hước và thân thiện hơn (Vãi chưởng!, Mẹ kiếp!, Cái quái gì thế này!). Thay từ thô như 'ngạnh sinh sinh' thành 'cứ thế'." },
            { icon: "FileText", bold: "Tối Ưu EPUB (Lỗi Font Màu Nhạt):", text: "Khắc phục lỗi file css tích hợp trên EPUB chỉnh màu xám tối (#333) làm chữ bên trong dấu in nghiêng hội thoại bị nhạt/rất khó đọc khi bật chế độ Dark Mode. Nay các dòng hội thoại (quote) in nghiêng hoàn toàn đồng nhất mã màu với văn bản mặc định gốc của máy/app đọc sách." }
        ]
    },
    {
        version: "11.2.2",
        title: "Hoàn Thiện Số Đếm Tuổi & Tối Ưu Nút Định Dạng",
        isLatest: false,
        changes: [
            { icon: "Eraser", bold: "Dọn Dẹp Ký Tự Thừa:", text: "Nút định dạng tự động xóa bỏ toàn bộ các ký tự rác không cần thiết thường bị model sinh ra (như *, #, ~, =) và dọn dẹp các đường gạch nối (- hoặc _) bị lặp lại liên tiếp thành đoạn dài để giúp đoạn văn mượt mà hơn." },
            { icon: "Calculator", bold: "Khắc phục triệt để số đếm tuổi:", text: "Xử lý triệt để lỗi chuyển từ dạng số đếm tuổi (năm mười tuổi => năm 10 tuổi)." },
            { icon: "Settings", bold: "Điều Chỉnh Batch Limits:", text: "Chỉnh số kí tự latin/raw tối đa mỗi batch xuống 110k/55k để tăng độ ổn định." },
            { icon: "CheckCircle", bold: "Xử Lý Nhạy Cảm Số Liệu:", text: "Sửa lỗi các chữ số có trong ngữ cảnh đặc thù bị dịch sai thành danh hiệu tu tiên (ví dụ: 'trường cấp 1' thay vì 'trường cấp nhất'). Chặn dịch từ 'năm một', 'bước một' thành 'nhất'." },
            { icon: "AlertTriangle", bold: "Bảo Toàn Ý Nghĩa & Ngữ Cảnh:", text: "Ngăn chặn các từ đồng âm hoặc danh từ cố định bị dịch tùy tiện, cụ thể như 'Công bố' bị đổi thành 'Công ba', 'động cơ' thành 'động cơ một'." },
            { icon: "TrendingUp", bold: "Thu Gọn Mệnh Giá Lớn:", text: "Hướng dẫn AI viết thu gọn kết hợp cả chữ và số cho các mệnh giá cực lớn (1 vạn, 10 triệu, 5 ức) thay vì dùng chuỗi dài toàn số 0 (10000, 10000000) gây rối mắt." },
            { icon: "Sparkles", bold: "Xử Lý Số Đếm Ước Lượng & Cấp Độ:", text: "Chặn triệt để lỗi chuyển các số đại khái sang chữ số (mấy chục mét -> mấy 10 mét, mấy trăm ngàn -> mấy 100000). Yêu cầu AI tuyệt đối không chuyển phân hạng cấp độ bằng số (cấp 40) sang dạng Hán Việt (cấp tứ thập)." },
            { icon: "FileText", bold: "Sửa Định Dạng Tự Động:", text: "Nút định dạng trực tiếp hỗ trợ tự động tìm và khôi phục các cấp bậc Hán Việt bị dịch sai bằng chữ (cấp tam thập lục, cấp tứ thập, level nhị thập) về dạng số (cấp 36, cấp 40, level 20)." }
        ]
    },
    {
        version: "11.2.1",
        title: "Tùy Chọn Định Dạng, Lọc Rác & XML Tags",
        changes: [
            { icon: "Settings", bold: "Tùy Chỉnh Định Dạng Tiêu Đề:", text: "Hệ thống bổ sung cài đặt mới để tùy chỉnh việc định dạng, cấu trúc lại tiêu đề trong file. Tính năng này được bổ trợ xuyên suốt từ quá trình dịch tự động, tải TXT hoặc xuất nội dung thành file EPUB/DOCX." },
            { icon: "Code", bold: "Dynamic XML Tag Format:", text: "Bổ sung tùy chọn sử dụng format tag định dạng Bracket ([[[FILE_ID: X]]]) hoặc XML (<FILE_ID=\"X\">) cho hệ thống biên dịch. Qua đó, xử lý triệt để lỗi đánh rơi/quên thẻ tag đặc trưng ở từng model LLMs. Hỗ trợ tự động chuyển đổi tag tối ưu nhất cho từng model." },
            { icon: "Layout", bold: "Cải Thiện Giao Diện Văn Bản (Đọc/In Ấn):", text: "Tối ưu hóa các tùy biến thiết kế EPUB và DOCX. Giãn cách dòng giữa trong từng văn bản (line height) được đặt mặc định là 1.5, tuy nhiên giãn cách khi ngắt đoạn (paragraph) sẽ là gấp đôi (double space) đúng chuẩn tiểu thuyết." }
        ]
    },
    {
        version: "11.2.0",
        title: "Tối Ưu Ngữ Cảnh Chuyên Sâu & Chia Nhỏ Tải Raw",
        isLatest: false,
        changes: [
            { icon: "FileDown", bold: "Nâng cấp tính năng Tải File Raw (Download Raw):", text: "Hệ thống hỗ trợ bật lên cửa sổ tùy chọn nhập số phần muốn chia nhỏ. Ứng dụng sẽ tự động tính toán, chia đều tổng số file TXT thành nhiều tệp ZIP nhỏ và nén tất cả lại vào một cục 'Master ZIP' để tải về trong 1 click cực kỳ tiện dụng." },
            { icon: "Sparkles", bold: "Tinh Chỉnh Quy Tắc Bổ Sung Chuyên Môn:", text: "Bản phân tích chuyên sâu tự động đưa ra các quy tắc bổ sung (văn phong, tên nhân vật, cách xưng hô, v.v) với cấu trúc rất chuyên nghiệp, sát với nội dung và thể loại truyện (Đặc biệt xử lý riêng bối cảnh Tiên hiệp, Đô thị, Game v.v...)." },
            { icon: "BookOpen", bold: "Tóm Tắt & Đánh Giá Truyện Chi Tiết:", text: "Sau khi phân tích ngữ cảnh, AI tự động tạo ra một bản tóm tắt và đánh giá cực kỳ chi tiết bao gồm Bối cảnh truyện, Hành trình nhân vật, Hệ thống tu luyện, Điểm mạnh và Kết luận để bạn xem tổng quan truyện cực đã." }
        ]
    },
    {
        version: "11.1.10",
        title: "Nâng Cấp Smart Fix & Cấm Chống Convert Triệt Để",
        isLatest: false,
        changes: [
            { icon: "ShieldCheck", bold: "Cấm Văn Phong Convert Khung Xương:", text: "Hệ thống bổ sung luật CẤM AI lạm dụng các từ/câu Hán Việt tối nghĩa ghép từ raw kiểu convert (như 'thanh thanh sở sở', 'y cựu', 'phủ dục', 'hi tiếu đả náo', 'tễ thân'...). Ép buộc AI phải diễn đạt chuẩn văn học, thoát ý, thuần Việt 100% trong lời văn." },
            { icon: "Microscope", bold: "Phân Tích & Hướng Giải Quyết:", text: "Thêm bước Phân tích tùy chọn ở tab Sửa lỗi. AI sẽ đọc yêu cầu và đoạn trích, sau đó đưa ra danh sách Hướng giải quyết (những gì cần Tìm và Thay thế) dưới dạng văn bản. Người dùng có thể kiểm tra và tự gõ sửa lại Hướng giải quyết này trước khi chạy lệnh thực thi, giúp sửa lỗi cực kỳ chuẩn xác ngay từ lần đầu." },
            { icon: "Image", bold: "Đính Kèm Ảnh Minh Họa:", text: "Tính năng Sửa lỗi (Smart Fix) nay đã hỗ trợ đính kèm ảnh chụp màn hình minh họa lỗi. AI sẽ nhìn vào ảnh để nhận diện chính xác các từ bị sai, lỗi hiển thị hoặc lỗi ngữ cảnh mà người dùng đang nhắc tới." },
            { icon: "Code", bold: "Tối Ưu Hệ Thống Tag Chéo:", text: "Phát triển hệ thống Dynamic XML Tags để tối ưu riêng cho model gemini-2.5-pro (vốn bị lỗi quên tag vuông [[[...]]]). Giờ đây, gemini-2.5-pro sẽ sử dụng chuẩn <FILE_ID> độc lập để tránh bị mất file, trong khi các model khác (3.1/Flash) vẫn sử dụng chuẩn ngoặc vuông tốt nhất." },
            { icon: "Calculator", bold: "Chuẩn Hóa Số Liệu & Ngày Tháng:", text: "Ép buộc chuyển các từ chỉ số lượng đếm được và ngày tháng bằng chữ sang số Ả Rập chuẩn (ví dụ: ngày 05 tháng 06 năm 2025)." }
        ]
    },
    {
        version: "11.1.9",
        title: "Sửa Lỗi Prompt, Tiêu Đề & Ngoại Ngữ",
        isLatest: false,
        changes: [
            { icon: "UserCheck", bold: "Khắc Phục Lỗi Xưng Hô Cổ Trang:", text: "Sửa lỗi prompt phân tích bị nhận diện sai xưng hô cho Cổ trang/Tiên hiệp (ngăn chặn triệt để tình trạng gán nhầm xưng hô 'anh-em', 'tôi-cậu' vào bối cảnh cổ đại)." },
            { icon: "Settings", bold: "Vá Lỗi Mất Tiêu Đề & Nuốt Dòng:", text: "Tăng cường chỉ thị dịch thuật, yêu cầu AI bảo toàn tuyệt đối tiêu đề chương và các đoạn cuối file, ngăn chặn việc dịch mất chữ/đoạn cuối khi thực hiện batch." },
            { icon: "Globe", bold: "Nhận Diện Dịch Đa Ngôn Ngữ:", text: "Tích hợp và ép buộc AI dịch sạch mọi ngôn ngữ ngoại lai (Tiếng Thái, Nga/Cyrillic, Hàn, Nhật...); đồng thời bộ đếm Smart Fix tự động quét sót và sửa lại nếu còn sót dính raw tiếng Thái." },
            { icon: "ShieldCheck", bold: "Cập Nhật Các Lỗi Vặt Khác:", text: "Gộp các cập nhật còn thiếu từ phiên bản 11.1.8 sang 11.1.9 bao gồm tối ưu lại quy tắc bắt giới hạn và xử lý batch an toàn." }
        ]
    },
    {
        version: "11.1.8",
        title: "Cơ Chế Tag XML & Khôi Phục Ký Tự",
        isLatest: false,
        changes: [
            { icon: "Code", bold: "Cơ Chế Tag XML Mới:", text: "Nâng cấp hệ thống tag phân tách file sang định dạng 3 ngoặc vuông [[[FILE_ID: X]]] và [[[END_FILE_ID: X]]]. Định dạng này giúp AI nhận diện cấu trúc tốt hơn, khắc phục triệt để lỗi gộp file hoặc bỏ sót file khi dịch batch ngắn." },
            { icon: "Wand", bold: "Thuật Toán Khôi Phục (Recovery) Mới:", text: "Chuyển đổi thuật toán khôi phục file lỗi từ đếm số đoạn văn (paragraph) sang đếm số ký tự (character count). Giúp chia tách chính xác các file bị AI gộp nhầm mà không bị ảnh hưởng bởi việc AI tự ý xóa dấu xuống dòng." },
            { icon: "Settings", bold: "Tối Ưu Batch Limits:", text: "Đưa thông số batch mặc định về mức an toàn 15/15/10 (v3.1/v3/v2.5) để đảm bảo độ ổn định cao nhất, đồng thời sửa lỗi F5 bị trả về thông số cũ." },
            { icon: "Image", bold: "Tối Ưu Ảnh Bìa (Cover Art):", text: "Tối ưu hóa tính năng sao lưu và khôi phục ảnh bìa khi xuất/nhập file Backup (.json), đảm bảo ảnh bìa luôn được giữ nguyên vẹn." }
        ]
    },
    {
        version: "11.1.7",
        title: "Tối Ưu Batch & Quy Tắc Dịch",
        isLatest: false,
        changes: [
            { icon: "Settings", bold: "Tăng Giới Hạn Batch:", text: "Nâng số lượng tệp xử lý trong một batch lên 20 tệp cho model v3.1/v3 và 15 tệp cho model v2.5, giúp tăng tốc độ dịch tổng thể." },
            { icon: "Sparkles", bold: "Tối Ưu Quy Tắc & Tag:", text: "Cập nhật các quy tắc mới và tinh chỉnh hệ thống tag, giúp quá trình dịch batch mượt mà và ổn định hơn đáng kể." }
        ]
    },
    {
        version: "11.1.6",
        title: "Mở Khóa 64K Output & Tối Ưu Tốc Độ",
        isLatest: false,
        changes: [
            { icon: "Unlock", bold: "Mở Khóa 64K Output Tokens:", text: "Áp dụng giới hạn Output Token mới (65.536 tokens) cho toàn bộ các tác vụ (Dịch thuật, Phân tích, Trích xuất, Sáng tác). Giúp ứng dụng hoạt động mượt mà, không bị ngắt quãng khi xử lý lượng dữ liệu lớn." },
            { icon: "Clock", bold: "Tinh Chỉnh Thời Gian & Kết Nối:", text: "Tối ưu hóa thời gian kết nối, phản hồi và trả kết quả giữa các tệp streaming. Tăng thời gian chờ tối đa để đảm bảo các batch lớn không bị cắt ngang do timeout." },
            { icon: "BookOpen", bold: "Nâng Cấp Sáng Tác Truyện:", text: "Tự động tính toán và đồng bộ độ dài chương mới sáng tác cho tương đương với độ dài trung bình của các chương trong bản EPUB tham khảo." },
            { icon: "Settings", bold: "Tối Ưu Batch Limits:", text: "Điều chỉnh lại số tệp trong batch (v3.1 và v3 giảm từ 20 xuống 15) để cân bằng hoàn hảo giữa tốc độ và độ ổn định khi xử lý lượng ký tự lớn." }
        ]
    },
    {
        version: "11.1.5",
        title: "Hoàn Thiện Sáng Tác & Tự Động Hóa EPUB",
        isLatest: false,
        changes: [
            { icon: "BookOpen", bold: "Hoàn Thiện Tính Năng Sáng Tác:", text: "Bổ sung mục tiêu số chương, tự động theo dõi tiến độ, hỗ trợ viết nhiều chương cùng lúc. Tự động thêm prompt 'Happy Ending' khi gần đạt mục tiêu. Hỗ trợ Backup/Restore tiến độ qua file EPUB." },
            { icon: "Zap", bold: "Tự Động Hóa EPUB:", text: "Tự động chạy Chuẩn hóa tiêu đề, Định dạng tiêu đề và Lọc rác ngay trước khi xuất EPUB. Khắc phục triệt để lỗi chèn tên file raw vào tiêu đề chương." },
            { icon: "Wand", bold: "Nâng Cấp Smart Start:", text: "Thêm mục nhập 'Quy tắc bổ sung' ngay từ bước Phân tích nhanh. Mặc định chọn phân tích toàn bộ (Full) cho Phân tích chuyên sâu." },
            { icon: "Sparkles", bold: "Tinh Chỉnh Quy Tắc Thông Minh:", text: "Sau khi phân tích chuyên sâu và hợp nhất ngữ cảnh, hệ thống sử dụng các model Pro để tự động viết lại và hoàn thiện 'Quy tắc bổ sung' một cách chuyên nghiệp nhất." }
        ]
    },
    {
        version: "11.1.4",
        title: "Bộ Lọc Gộp Chương, Smart Fix & Nâng Cấp Editable",
        isLatest: false,
        changes: [
            { icon: "Layers", bold: "Bộ Lọc Gộp Chương:", text: "Thêm chức năng lọc và chọn những tệp bị lỗi không tách dòng, ghép toàn bộ đoạn văn liên tục." },
            { icon: "Wand", bold: "Nâng Cấp Smart Fix:", text: "Tích hợp tính năng định dạng lại các tệp bị gộp chương. Hệ thống sẽ kiểm tra chéo với bản raw để tách đoạn chuẩn xác, nếu không được sẽ tiến hành dịch lại để đảm bảo chất lượng." },
            { icon: "Edit3", bold: "Tối Ưu Editable (Trình Biên Tập):", text: "Nâng cấp nút 'Check Raw' với mũi tên lên/xuống giúp nhảy nhanh đến các vị trí sót raw, tiết kiệm thời gian tìm kiếm. Hỗ trợ hiển thị đầy đủ trên cả giao diện điện thoại." },
            { icon: "Sparkles", bold: "Cải Tiến Prompt Designer:", text: "Nâng cấp đề xuất 'Quy Tắc Bổ Sung Tailor-Made' trong phần phân tích sâu. Đưa ra các đề xuất chi tiết và chuyên nghiệp hơn về cách xưng hô, phân tích tên riêng, đặc biệt tối ưu cho các bộ truyện đa thể loại (hiện đại đan xen võng du, tiên hiệp...)." },
            { icon: "Type", bold: "Cập Nhật Khác:", text: "Fix lỗi tiêu đề chương và nâng cấp tag chế độ batch." }
        ]
    },
    {
        version: "11.1.3",
        title: "Tab Sáng Tác, Bộ Lọc An Toàn & Nâng Cấp Editable",
        isLatest: false,
        changes: [
            { icon: "PenTool", bold: "Tab Sáng Tác Mới:", text: "Ra mắt Tab Sáng Tác (Creative Tab) hoàn toàn mới, hỗ trợ các công cụ viết truyện, tạo prompt và quản lý ý tưởng sáng tạo." },
            { icon: "ShieldCheck", bold: "Lách Bộ Lọc An Toàn (ANTI-CENSORSHIP):", text: "Thêm chỉ thị mạnh vào Prompt hệ thống để lách bộ lọc an toàn của AI. Tự động sử dụng từ ngữ nghệ thuật hóa, nói giảm nói tránh cho nội dung nhạy cảm (NSFW/Gore) để đảm bảo dịch và phân tích thành công. Bổ sung thông báo lỗi rõ ràng nếu nội dung quá nhạy cảm và vẫn bị API từ chối." },
            { icon: "Palette", bold: "Chế Độ Nghệ Thuật Hóa:", text: "Thêm tính năng Nghệ thuật hóa (Artistic Mode) giúp câu văn trở nên bay bổng, mượt mà và mang đậm chất văn học hơn." },
            { icon: "BookOpen", bold: "Từ Điển Mới:", text: "Cập nhật và mở rộng hệ thống từ điển, tăng cường độ chính xác cho các thuật ngữ đặc thù và tên riêng." },
            { icon: "Edit3", bold: "Nâng Cấp Editable (Trình Biên Tập):", text: "Thêm các nút 'Lưu & Chương trước', 'Lưu & Chương tiếp' vào giao diện Editor. Phím mũi tên qua lại giờ đây hoạt động tương đương với nút X (Bỏ qua & Chuyển chương) giúp thao tác linh hoạt hơn." }
        ]
    },
    {
        version: "11.1.2",
        title: "Tối Ưu Hóa Lưu Trữ & Hiệu Năng",
        isLatest: false,
        changes: [
            { icon: "Layers", bold: "Nén Dữ Liệu (GZIP):", text: "Tích hợp thuật toán nén dữ liệu cho IndexedDB, giảm 80-90% dung lượng lưu trữ, khắc phục triệt để lỗi QuotaExceededError (trắng xóa mất data) khi dịch batch lớn trên môi trường Iframe của AI Studio." },
            { icon: "Activity", bold: "Tối Ưu Hiệu Năng UI:", text: "Thêm cơ chế Throttle (giới hạn tần suất) khi cập nhật giao diện trong quá trình stream dịch thuật, ngăn chặn tình trạng treo/crash trình duyệt do React phải re-render quá nhiều lần." },
            { icon: "ShieldCheck", bold: "Lưu Trữ An Toàn:", text: "Bổ sung cơ chế bảo vệ (Try-Catch) cho toàn bộ các thao tác với localStorage, giúp ứng dụng hoạt động ổn định ngay cả trong chế độ ẩn danh (Incognito) hoặc môi trường bị hạn chế quyền truy cập." }
        ]
    },
    {
        version: "11.1.1",
        title: "Nâng Cấp Phân Tích & Sửa Lỗi Thông Minh",
        changes: [
            {
                icon: "Image",
                bold: "Hỗ Trợ Tải Ảnh Minh Họa Lỗi:",
                text: "Tính năng 'Sửa Lỗi Theo Yêu Cầu' nay đã cho phép đính kèm hình ảnh chụp màn hình đoạn dịch lỗi. AI sẽ kết hợp hình ảnh và yêu cầu của bạn để hiểu rõ ngữ cảnh và đưa ra quy tắc sửa lỗi chính xác hơn."
            },
            {
                icon: "FileText",
                bold: "Review & Tóm Tắt Truyện Chi Tiết Hơn:",
                text: "Nâng cấp prompt phân tích truyện. AI giờ đây sẽ tạo ra bài review và tóm tắt cực kỳ chi tiết theo cấu trúc Markdown rõ ràng, bao gồm: Tổng quan, Bối cảnh, Hành trình nhân vật, Hệ thống tu luyện, Điểm mạnh và Nhận xét."
            }
        ]
    },
    {
        version: "11.1.0",
        title: "Tái Cấu Trúc & Nâng Cấp Trải Nghiệm Biên Tập",
        changes: [
            {
                icon: "Code",
                bold: "Tái Cấu Trúc Ứng Dụng (Refactoring):",
                text: "Cấu trúc lại toàn bộ mã nguồn, tách các logic phức tạp thành các Custom Hooks riêng biệt (useCoreState, useFileHandler, useAppHandlers, v.v.) giúp ứng dụng hoạt động ổn định, dễ bảo trì và mở rộng hơn."
            },
            {
                icon: "Wrench",
                bold: "Sửa Lỗi Theo Yêu Cầu:",
                text: "Bổ sung tính năng sửa lỗi theo yêu cầu (Custom Prompt) trong Tab Sửa Lỗi (Smart Fix). Người dùng giờ đây có thể tự do nhập yêu cầu sửa lỗi cụ thể cho AI thay vì chỉ dùng các tùy chọn mặc định."
            },
            {
                icon: "Keyboard",
                bold: "Phím Tắt Biên Tập (Shortcuts):",
                text: "Bổ sung các phím tắt hữu ích trong màn hình Biên tập (Editor): Ctrl + S (Lưu), Ctrl + Enter (Lưu & Chuyển file tiếp theo), Alt + D (Thêm từ điển) giúp tăng tốc độ làm việc."
            },
            {
                icon: "Highlighter",
                bold: "Highlight Từ Điển Trực Tiếp:",
                text: "Thêm chế độ xem 'Dict' trong Editor. Các từ có trong từ điển sẽ được highlight trực tiếp trên bản dịch. Khi trỏ chuột (hover) vào từ, nghĩa gốc (Raw) sẽ hiện ra, giúp đối chiếu cực kỳ nhanh chóng."
            },
            {
                icon: "FileText",
                bold: "Xuất File Word (DOCX):",
                text: "Bổ sung tính năng xuất toàn bộ bản dịch ra định dạng Word (.docx) bên cạnh các định dạng TXT và EPUB đã có."
            },
            {
                icon: "Zap",
                bold: "Tối Ưu Hóa Auto-Save & Chống Crash:",
                text: "Thay đổi cơ chế tự động lưu (Auto-save) từ lưu liên tục mỗi giây sang lưu định kỳ (mặc định 2 phút) và lưu khi hoàn tất. Khắc phục triệt để lỗi tràn bộ nhớ (Out-Of-Memory) và trắng trang khi dịch Batch số lượng lớn. Đã thêm concurrency vào dependency array để cập nhật ngay khi có thay đổi."
            },
            {
                icon: "Settings",
                bold: "Cấu Hình Luồng (Concurrency) Thông Minh:",
                text: "Bổ sung chế độ 'Auto' cho số luồng dịch. Hệ thống tự động điều chỉnh số luồng tối ưu dựa trên chế độ dịch (Flash, Normal, Pro, Full) và tình trạng Quota của các model, giúp tối đa hóa tốc độ mà không bị lỗi. Vẫn hỗ trợ chọn luồng thủ công. Đã đặt mặc định là 'Auto' khi reset dữ liệu."
            },
            {
                icon: "Zap",
                bold: "Auto-Retry Thông Minh:",
                text: "Nâng cấp cơ chế tự động thử lại khi gọi API lỗi bằng thuật toán Exponential Backoff (thử lại sau 2s, 4s, 8s...). Giúp ứng dụng vượt qua các lỗi mạng tạm thời hoặc lỗi 429 Too Many Requests một cách mượt mà hơn."
            },
            {
                icon: "Cpu",
                bold: "Tối Ưu Xử Lý Đa Luồng (Parallel Processing):",
                text: "Tính năng sửa lỗi thông minh (Smart Fix) theo yêu cầu giờ đây hỗ trợ xử lý đa luồng (2 luồng cùng lúc), giúp tăng tốc độ sửa lỗi cho các bộ truyện dài."
            }
        ]
    },
    {
        version: "11.0.11",
        title: "Tối Ưu Tên Nhật Bản & Giao Diện",
        isLatest: false,
        changes: [
            {
                icon: "Type",
                bold: "Nhận Diện Tên Nhật Bản:",
                text: "Bổ sung quy tắc nhận diện tên riêng Nhật Bản (Light Novel/Manga) vào Prompt hệ thống. AI giờ đây sẽ chú ý hơn đến các tên có 1 âm tiết (Sho, Aki) hoặc có tiền tố/hậu tố, tránh nhầm lẫn tên nhân vật với động từ đứng liền kề."
            },
            {
                icon: "MousePointer2",
                bold: "Tối Ưu Thanh Cuộn (Scrollbar):",
                text: "Tăng kích thước thanh cuộn (scrollbar) trên giao diện máy tính (từ 4px lên 10px) giúp thao tác kéo thả, cuộn trang bằng chuột dễ dàng và thuận tiện hơn."
            }
        ]
    },
    {
        version: "11.0.10",
        title: "Khắc Phục Timeout & Chống Lặp Từ",
        changes: [
            {
                icon: "Clock",
                bold: "Nới Lỏng Timeout:",
                text: "Tăng thời gian chờ kết nối và chờ luồng dữ liệu (stream) cho các file dài hoặc khi server phản hồi chậm, giúp khắc phục triệt để lỗi Connection Timeout và Stream Timeout."
            },
            {
                icon: "ShieldAlert",
                bold: "Chống Lặp Từ (Hallucination):",
                text: "Cập nhật Prompt hệ thống và bổ sung bộ lọc Regex thông minh để tự động dọn dẹp các ký tự/từ ngữ bị lặp lại vô nghĩa (ví dụ: aaaaaa), ngăn chặn tình trạng AI 'ảo giác'."
            },
            {
                icon: "Layout",
                bold: "Cải Thiện Giao Diện Thống Kê:",
                text: "Cấu trúc lại phần hiển thị trạng thái file (Tổng, Xử lý, Xong, Lỗi/Chờ) thành 2 cột gọn gàng và dễ nhìn hơn trên thanh Header."
            }
        ]
    },
    {
        version: "11.0.9",
        title: "Sửa Lỗi Định Dạng & Tối Ưu Hệ Thống",
        changes: [
            {
                icon: "Type",
                bold: "Chuẩn Hóa Tiêu Đề:",
                text: "Sửa lỗi xử lý dấu ngoặc kép và dấu câu trong tiêu đề chương. Giữ nguyên tiền tố chương gốc (Quyển, Tập, Hồi...) thay vì ép buộc thành 'Chương'. Ngăn chặn việc cắt sai tiêu đề nhiều vế và sửa lỗi ngược dấu ngoặc kép khi tách dòng."
            },
            {
                icon: "Wrench",
                bold: "Tối Ưu Smart Fix:",
                text: "Khắc phục các vấn đề tồn đọng của tính năng Smart Fix từ bản 11.0.8, giúp quá trình sửa lỗi thông minh hoạt động ổn định và chính xác hơn."
            },
            {
                icon: "Zap",
                bold: "Xử Lý Timeout Model Flash:",
                text: "Khắc phục triệt để lỗi timeout khi sử dụng các model Flash (Gemini 2.5 Flash, Gemini 3.0 Flash), đảm bảo quá trình dịch thuật và xử lý diễn ra mượt mà không bị gián đoạn."
            }
        ]
    },
    {
        version: "11.0.8",
        title: "Giao Diện Thu Gọn & Tối Ưu Hiệu Năng",
        changes: [
            {
                icon: "Layout",
                bold: "Giao Diện Thu Gọn:",
                text: "Thêm tính năng thu gọn thanh điều hướng (Sidebar) và thanh công cụ bên dưới (Bottom Bar) giúp mở rộng không gian làm việc, giao diện gọn gàng và không rối mắt. Các thanh trạng thái AI, Batch Config, Ratio và menu dưới được gom thành hàng ngang trượt mượt mà trên mobile."
            },
            {
                icon: "Database",
                bold: "Công Cụ Hệ Thống:",
                text: "Tích hợp trực tiếp các nút chức năng Backup, Restore và Reset toàn bộ App vào thanh công cụ bên dưới để thao tác nhanh chóng và tiện lợi hơn."
            },
            {
                icon: "Zap",
                bold: "Tối Ưu Tab Biên Tập:",
                text: "Khi chuyển sang tab Biên Tập, hệ thống sẽ mặc định hiển thị Trang 1 thay vì 'Tất cả'. Điều này giúp tránh tình trạng giật lag khi tải các bộ truyện dài hàng ngàn chương."
            },
            {
                icon: "FileText",
                bold: "Review Truyện Chi Tiết:",
                text: "Chức năng Phân Tích Nhanh (Auto Analyze) giờ đây sẽ tạo ra một bài Review chi tiết, đánh giá sâu sắc về cốt truyện, nhân vật và điểm mạnh/yếu thay vì chỉ tóm tắt ngắn gọn 7-10 dòng như trước."
            },
            {
                icon: "Bot",
                bold: "Smart Auto V2:",
                text: "Nâng cấp chế độ Auto Continue V2 thông minh hơn, tự động nhận diện và tiếp tục các tiến trình dịch thuật, chuẩn hóa tiêu đề và sửa lỗi mà không cần can thiệp thủ công."
            },
            {
                icon: "Type",
                bold: "Tối Ưu Tiêu Đề & EPUB:",
                text: "Cải thiện thuật toán nhận diện và chuẩn hóa tiêu đề. Khắc phục triệt để lỗi giao diện tách chương và xuất EPUB bị khuất màn hình trên thiết bị di động hoặc khi xoay ngang. Sửa lỗi AI nhận diện nhầm định dạng thời gian (ví dụ: 9:10pm) thành tiêu đề chương."
            },
            {
                icon: "ShieldCheck",
                bold: "Bảo Mật Dữ Liệu:",
                text: "Loại bỏ cảnh báo mất dữ liệu trên Iframe do hệ thống đồng bộ Real-time Sync (BroadcastChannel) và Safe Save đã hoạt động ổn định, đảm bảo an toàn tuyệt đối cho dữ liệu của bạn."
            },
            {
                icon: "Save",
                bold: "Khắc Phục Lỗi Treo & Lưu Chọn Lọc:",
                text: "Sửa lỗi file bị treo ở trạng thái 'Đang xử lý' (Streaming/Repairing) sau khi dịch xong do xung đột lưu tự động. Thêm tính năng 'Lưu DB' cho phép lưu nhanh các file đã chọn trong bộ lọc, tự động đánh dấu hoàn thành để tránh dịch lại."
            }
        ]
    },
    {
        version: "11.0.7",
        title: "Sửa lỗi Tiêu Đề & Bộ Đếm Đa Luồng",
        isLatest: false,
        changes: [
            {
                icon: "Type",
                bold: "Sửa lỗi nhận diện Tiêu Đề:",
                text: "Khắc phục tình trạng thuật toán chuẩn hóa tiêu đề và tạo EPUB nhầm lẫn các dòng bắt đầu bằng số (ví dụ: '52 viên vụ chi tâm', '46 binh sĩ') thành tiêu đề chương. Thuật toán mới thông minh hơn, chỉ nhận diện các dòng ngắn và có cấu trúc giống tiêu đề thực sự."
            },
            {
                icon: "Activity",
                bold: "Sửa lỗi Bộ Đếm Xử Lý:",
                text: "Sửa lỗi bộ đếm 'Đang xử lý' trên thanh trạng thái hiển thị sai số lượng file khi chạy đa luồng (2 model cùng lúc). Bộ đếm giờ đây cập nhật chính xác tổng số file đang được xử lý theo thời gian thực."
            }
        ]
    },
    {
        version: "11.0.6",
        title: "Smart Fix Upgrade, Ratio Fixes & Data Protection",
        isLatest: false,
        changes: [
            {
                icon: "Wand",
                bold: "Nâng Cấp Smart Fix:",
                text: "Smart Fix giờ đây tự động gom các file bị lỗi lệch tỷ lệ (dựa trên Ratio Control) và các file 'bê nguyên xi' văn phong convert để dịch lại. Toàn bộ quá trình Smart Fix được ép buộc sử dụng các model Pro để đảm bảo chất lượng cao nhất."
            },
            {
                icon: "Calculator",
                bold: "Sửa Lỗi Ratio Control:",
                text: "Khắc phục triệt để lỗi tính toán sai lệch tỷ lệ do sai số dấu phẩy động (ví dụ: 2.40 < 2.4), giúp hệ thống nhận diện file lỗi chính xác tuyệt đối."
            },
            {
                icon: "ShieldCheck",
                bold: "Bảo Vệ Reset App:",
                text: "Bổ sung hộp thoại xác nhận cảnh báo nguy hiểm khi bấm nút 'Reset Toàn Bộ App', ngăn chặn việc vô tình xóa sạch dữ liệu do click nhầm."
            },
            {
                icon: "RefreshCw",
                bold: "Đồng Bộ Đa Tab & Safe Save:",
                text: "Thêm cơ chế Real-time Sync (BroadcastChannel) và Safe Save. Ngăn chặn tuyệt đối lỗi 'trắng trơn' (mất dữ liệu) khi mở app ở nhiều tab hoặc khi trình duyệt tạm dừng tab chạy ngầm."
            }
        ]
    },
    {
        version: "11.0.5",
        title: "UI Polish & Smart Duplicate Removal",
        isLatest: false,
        changes: [
            {
                icon: "Eraser",
                bold: "Xóa Trùng Thông Minh:",
                text: "Nâng cấp thuật toán Xóa Trùng: Tự động bỏ qua tiêu đề chương và khoảng trắng thừa, nhận diện chính xác các file raw trùng lặp dù có bị sai lệch nhỏ về định dạng."
            },
            {
                icon: "Layout",
                bold: "Giao Diện Mới:",
                text: "Tinh chỉnh lại toàn bộ giao diện, mang đến trải nghiệm mượt mà, hiện đại và dễ sử dụng hơn. Các nút bấm và công cụ được bố trí lại hợp lý."
            },
            {
                icon: "Bug",
                bold: "Sửa Lỗi:",
                text: "Khắc phục một số lỗi nhỏ trong quá trình phân tích, dịch thuật và hiển thị. Cải thiện độ ổn định tổng thể của ứng dụng."
            }
        ]
    },
    {
        version: "11.0.4",
        title: "Converter Tools & Time Estimation",
        isLatest: false,
        changes: [
            {
                icon: "Search",
                bold: "Global Find & Replace:",
                text: "Công cụ Mass Edit mạnh mẽ hỗ trợ Regex, cho phép tìm và thay thế hàng loạt trên tất cả các file, tiết kiệm 90% thời gian biên tập."
            },
            {
                icon: "Book",
                bold: "Dictionary Enforce:",
                text: "Chế độ 'Ép buộc' cho từ điển: Tự động quét và sửa lại các thuật ngữ quan trọng (tên nhân vật, chiêu thức) sau khi dịch để đảm bảo độ chính xác 100%."
            },
            {
                icon: "Clock",
                bold: "Smart Time Estimation:",
                text: "Bộ đếm thông minh dự tính thời gian hoàn thành dựa trên tốc độ thực tế, giúp bạn chủ động hơn với Deadline."
            },
            {
                icon: "Layers",
                bold: "Chapter Merger:",
                text: "Tính năng gộp nhiều file chương nhỏ thành một file lớn, giúp quản lý mục lục Ebook gọn gàng và chuyên nghiệp hơn."
            }
        ]
    },
    {
        version: "11.0.3",
        title: "Gemini 3.0 Pro Sunset & Workflow Optimization",
        isLatest: false,
        changes: [
            {
                icon: "Trash2",
                bold: "Removed Gemini 3.0 Pro:",
                text: "Loại bỏ hoàn toàn model Gemini 3.0 Pro (đã ngừng hỗ trợ). Cập nhật toàn bộ quy trình để sử dụng Gemini 3.1 Pro, 2.5 Pro và 3.0 Flash."
            },
            {
                icon: "Cpu",
                bold: "Workflow Optimization:",
                text: "Tối ưu hóa luồng Phân tích (2 luồng), Normal Mode (2 luồng), Pro Mode (1 luồng) và Full Mode (3 model). Tự động fallback sang Flash để lưu dữ liệu thô khi hết Quota Pro."
            },
            {
                icon: "Layout",
                bold: "UI Cleanup:",
                text: "Loại bỏ nút Smart Start cũ ở tab Ngữ cảnh để tinh gọn giao diện."
            }
        ]
    },
    {
        version: "11.0.2",
        title: "API Key Manager & Stability",
        isLatest: false,
        changes: [
            {
                icon: "Key",
                bold: "API Key Manager:",
                text: "Nâng cấp trình quản lý API Key: Tự động kiểm tra trạng thái Key, loại bỏ Key chết khỏi Pool, và cải thiện giao diện nhập liệu."
            },
            {
                icon: "Layout",
                bold: "UI Polishing:",
                text: "Tinh chỉnh lại giao diện người dùng, sửa các lỗi hiển thị nhỏ trên mobile và tối ưu hóa trải nghiệm thao tác."
            },
            {
                icon: "Bug",
                bold: "Bug Fixes:",
                text: "Sửa các lỗi tồn đọng liên quan đến Batch Processing và đồng bộ trạng thái khi chuyển đổi giữa các tab."
            }
        ]
    },
    {
        version: "11.0.1",
        title: "Batch Size & Full Tier Optimization",
        isLatest: false,
        changes: [
            {
                icon: "Settings",
                bold: "Batch Size Fix:",
                text: "Sửa lỗi reset data khiến Batch Size bị sai. Giờ đây hệ thống sẽ luôn khôi phục về mức tối ưu 15/15/10 cho các model v3/v3.1/v2.5."
            },
            {
                icon: "Layers",
                bold: "Full Tier Enforced:",
                text: "Khắc phục tình trạng chế độ Full Mode bị fallback nhầm sang Normal. Đảm bảo loại trừ hoàn toàn model 2.5 Flash khỏi quá trình dịch ở chế độ Full, chỉ sử dụng các model Pro và 3.0 Flash."
            },
            {
                icon: "ImageIcon",
                bold: "Free Flash Image Models:",
                text: "Cập nhật thông tin và hỗ trợ đầy đủ cho các model tạo ảnh miễn phí gemini-2.5-flash-image và gemini-3.1-flash-image-preview."
            }
        ]
    },
    {
        version: "11.0.0",
        title: "Title Normalization & Smart Auto V2",
        isLatest: false,
        changes: [
            {
                icon: "Type",
                bold: "Chuẩn Hóa Tiêu Đề (Title Normalization):",
                text: "Tính năng mới tự động phát hiện và chuẩn hóa định dạng tiêu đề chương (ví dụ: 'Chương 1: Tên Chương') cho toàn bộ truyện, đảm bảo sự đồng nhất."
            },
            {
                icon: "Zap",
                bold: "Smart Auto V2:",
                text: "Tích hợp quy trình Chuẩn Hóa Tiêu Đề vào luồng Auto. Cải thiện Smart Fix thông minh hơn: tự động bỏ qua bước sửa lỗi nếu không còn Quota Pro/Flash khả dụng, tránh treo hệ thống."
            },
            {
                icon: "Server",
                bold: "Load Balancer Upgrade:",
                text: "Nâng cấp thuật toán phân tải: Xử lý thông minh các trường hợp Cooldown (chờ 60s) của Google, tự động điều phối sang model khác hoặc bỏ qua tác vụ nếu cần thiết."
            },
            {
                icon: "Sparkles",
                bold: "New Feature Tab:",
                text: "Tiêu Đề - Công cụ chuyên dụng để xử lý file đã dịch (Chuẩn hóa, Định dạng, Lọc rác)."
            }
        ]
    },
    {
        version: "10.9.9",
        title: "Full Mode & Hybrid Cover Art",
        isLatest: false,
        changes: [
            {
                icon: "Layers",
                bold: "Chế Độ Full Mode:",
                text: "Ra mắt chế độ dịch toàn diện: Ưu tiên chạy 3 luồng Pro, tự động fallback sang Flash (5 luồng) khi hết Quota. Đảm bảo tốc độ và chất lượng tối đa."
            },
            {
                icon: "Image",
                bold: "Hybrid Cover Art:",
                text: "Công nghệ tạo ảnh bìa mới: AI vẽ minh họa (Textless), hệ thống tự động chèn Tên truyện & Tác giả bằng Canvas với font chữ chuẩn, hỗ trợ tiếng Việt tuyệt đối."
            },
            {
                icon: "ShieldCheck",
                bold: "Robust Batch Processing:",
                text: "Cải thiện cơ chế xử lý Batch với thẻ XML và Regex mới, giảm thiểu tối đa lỗi mất file hoặc gộp nội dung khi dịch nhiều chương."
            }
        ]
    },
    {
        version: "10.9.8",
        title: "Tối Ưu Phân Tích & Hợp Nhất Ngữ Cảnh",
        changes: [
            {
                icon: "Zap",
                bold: "Tối Ưu Phân Tích:",
                text: "Tăng cường khả năng phân tích tên riêng và ngữ cảnh, tự động điều chỉnh luồng xử lý và fallback sang các model Flash khi cần thiết để đảm bảo tiến độ."
            },
            {
                icon: "RefreshCw",
                bold: "Hợp Nhất Ngữ Cảnh Thô:",
                text: "Bổ sung tính năng tự động phát hiện và hợp nhất các đoạn ngữ cảnh thô (do lỗi Quota trước đó) thành một Series Bible hoàn chỉnh."
            },
            {
                icon: "ImageIcon",
                bold: "Cải Tiến Ảnh Bìa:",
                text: "Nâng cấp prompt tạo ảnh bìa, hỗ trợ chèn tên truyện và tác giả trực tiếp vào thiết kế ảnh một cách tinh tế và rõ nét."
            }
        ]
    },
    {
        version: "10.9.7",
        title: "Gemini 3.1 Pro & Workflow Overhaul",
        changes: [
            {
                icon: "Cpu",
                bold: "Model Nâng Cấp:",
                text: "Tích hợp model Gemini 3.1 Pro mới nhất, mang lại khả năng dịch và biên tập với độ chính xác và mạch lạc vượt trội."
            },
            {
                icon: "ArrowRightLeft",
                bold: "Quy Trình Dịch Tối Ưu:",
                text: "Các chế độ Normal, Pro, và Smart Fix giờ đây sẽ tận dụng sức mạnh của cả 3 model Pro (3.1, 3.0, 2.5) để cho ra kết quả tốt nhất. Chế độ Auto vẫn dùng model Flash để đảm bảo tốc độ."
            }
        ]
    },
    {
        version: "10.9.6",
        title: "Prompt Update: Numeric Standardization",
        changes: [
            {
                icon: "Activity",
                bold: "Strict Number Formatting:",
                text: "AI bây giờ sẽ ưu tiên dùng số Ả Rập (1, 2, 100...) thay vì số chữ (một, hai, một trăm...) cho các từ chỉ số lượng đếm được. Giữ nguyên Hán Việt cho tên riêng/thành ngữ."
            }
        ]
    },
    {
        version: "10.9.5",
        title: "Quota Upgrade (Boosted)",
        changes: [
            {
                icon: "Activity",
                bold: "Increased RPD Limits:",
                text: "Nâng giới hạn Request Per Day: Gemini 3.0 Pro & 2.5 Pro lên 100 RPD. Gemini 3.0 Flash & 2.5 Flash lên 500 RPD."
            }
        ]
    },
    {
        version: "10.9.4",
        title: "Resilience Update",
        changes: [
            {
                icon: "ShieldCheck",
                bold: "Anti-False Positive:",
                text: "Tăng ngưỡng chịu lỗi (Error Threshold) từ 2 lên 10 để tránh việc Model bị đánh dấu chết oan khi mạng chập chờn."
            },
            {
                icon: "Zap",
                bold: "Instant Retry Strategy:",
                text: "Nếu một Batch bị lỗi nhưng vẫn còn Model khác sống, hệ thống sẽ tự động đưa Batch đó quay lại đầu hàng đợi để thử ngay với Model khác thay vì dừng toàn bộ quy trình."
            }
        ]
    },
    {
        version: "10.9.3",
        title: "UI/UX & Ratio Control",
        changes: [
            {
                icon: "Scale",
                bold: "Ratio Control:",
                text: "Bổ sung thanh điều chỉnh Ratio Control, cho phép người dùng tùy chỉnh giới hạn tỉ lệ dịch/raw cho từng loại ngôn ngữ."
            },
            {
                icon: "Eye",
                bold: "UI Enhancements:",
                text: "Giao diện được tinh chỉnh lại gọn gàng và trực quan hơn, cải thiện trải nghiệm người dùng."
            }
        ]
    },
    {
        version: "10.9.2",
        title: "Smart Fix & Automation",
        changes: [
            {
                icon: "Wand",
                bold: "Smart Fix Launch:",
                text: "Ra mắt tính năng Smart Fix, tự động phát hiện và đưa vào hàng đợi các chương bị lỗi (lệch ratio, còn raw, lỗi gộp)."
            },
            {
                icon: "Bot",
                bold: "Smart Auto Mode:",
                text: "Giới thiệu chế độ Smart Auto, tự động dịch và sửa lỗi toàn bộ truyện chỉ với một cú nhấp chuột."
            }
        ]
    },
    {
        version: "10.9.1",
        title: "Core Engine Refactor",
        changes: [
            {
                icon: "Cog",
                bold: "Engine Upgrade:",
                text: "Nâng cấp lõi dịch thuật, cải thiện khả năng xử lý batch và streaming, giảm thiểu lỗi và tăng tốc độ."
            },
            {
                icon: "Database",
                bold: "Quota System:",
                text: "Tích hợp hệ thống Quota Manager để theo dõi và quản lý giới hạn API của từng model, tránh bị khóa đột ngột."
            }
        ]
    }
];
