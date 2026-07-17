const formatted = "Chương 1:Tối thứ sáu ở nhà cũ Thẩm gia có chút náo nhiệt.";
const aggressiveSplitRegex = /^([ \t*#\[\]]*(?:.*?[ \t]*[\-:][ \t]*(?=.*?(?:Chương|Ngoại|Phụ|Phiên|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+\d+))?)?(Chương|Ngoại[ \t]*chương|Phụ[ \t]*chương|Phiên[ \t]*ngoại|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+(\d+)[ \t*#\[\]:.\-]*[ \t]+([A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ].*?)(?=\n|$)/gim;

console.log("With space required:", formatted.replace(aggressiveSplitRegex, (match, prefix, p1, p2, p3) => {
    return 'Replaced';
}));

const regex2 = /^([ \t*#\[\]]*(?:.*?[ \t]*[\-:][ \t]*(?=.*?(?:Chương|Ngoại|Phụ|Phiên|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+\d+))?)?(Chương|Ngoại[ \t]*chương|Phụ[ \t]*chương|Phiên[ \t]*ngoại|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+(\d+)[ \t*#\[\]:.\-]*[ \t]*([A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ].*?)(?=\n|$)/gim;
console.log("Without space required:", formatted.replace(regex2, (match, prefix, p1, p2, p3) => {
    return 'Replaced2';
}));
