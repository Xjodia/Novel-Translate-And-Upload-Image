const formatted = "Chương 1: Tối thứ sáu ở nhà cũ Thẩm gia có chút náo nhiệt.";
const aggressiveSplitRegex = /^([ \t*#\[\]]*(?:.*?[ \t]*[\-:][ \t]*(?=.*?(?:Chương|Ngoại|Phụ|Phiên|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+\d+))?)?(Chương|Ngoại[ \t]*chương|Phụ[ \t]*chương|Phiên[ \t]*ngoại|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+(\d+)[ \t*#\[\]:.\-]*[ \t]+([A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ].*?)(?=\n|$)/gim;

console.log(formatted.replace(aggressiveSplitRegex, (match, prefix, p1, p2, p3) => {
    if (p3 && p3.trim().length > 10) {
        const t = prefix ? `${prefix}${p1} ${p2}` : `${p1} ${p2}`;
        return `${t}\n\n${p3.trim()}`;
    }
    return match;
}));
