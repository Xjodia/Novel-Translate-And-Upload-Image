const regex = /^(?:\s*|【|\[|《)(?:(?:第\s*[0-9０-９零一二三四五六七八九十百千]+\s*[章話節回幕卷部].*)|(?:Hồi|HỒI)\s+(?:(?:\d+)|(?:[IVXLCDM]+))(?=[.:\s-]|$)(?![a-zA-Zà-ỹÀ-Ỹ]).*|(?:Chapter|CHAPTER|chapter|Chap|CHAP|chap|Ch|CH|ch|Chương|CHƯƠNG|chương|Tiết|TIẾT|tiết|Quyển|QUYỂN|quyển|Tập|TẬP|tập|Episode|EPISODE|episode|Vol\.?|VOL\.?|vol\.?|Book|BOOK|book|Màn|MÀN|màn|Phần|PHẦN|phần|Q|C|Arc|ARC|arc|Act|ACT|act|Session|SESSION|session)\s+(?:(?:\d+)|(?:[IVXLCDMivxlcdm]+))(?=[.:\s-]|$)(?![a-zA-Zà-ỹÀ-Ỹ]).*|[#＃][0-9０-９]+.*|(?:Ngoại\s*truyện|NGOẠI\s*TRUYỆN|ngoại\s*truyện).*|(?:Side\s*Story|SIDE\s*STORY|side\s*story).*|(?:Phiên\s*ngoại|PHIÊN\s*NGOẠI|phiên\s*ngoại).*|(?:Prologue|PROLOGUE|prologue).*|(?:Epilogue|EPILOGUE|epilogue).*|(?:Mở\s*đầu|MỞ\s*ĐẦU|mở\s*đầu).*|(?:Lời\s*dẫn|LỜI\s*DẪN|lời\s*dẫn).*|(?:Kết\s*thúc|KẾT\s*THÚC|kết\s*thúc).*|(?:Phần\s*kết|PHẦN\s*KẾT|phần\s*kết).*|(?:###)?\s*EPUB_CHAPTER_SPLIT.*)(?:】|\]|》)?$/m;

const lines = [
  '第1章當鋪郎君與舊朝太子',
  '第2章奇怪的搜查',
  '第3章爾卜爾筮，體無咎言',
  '第103章終極命格，仙王歸位（大結局）'
];

lines.forEach(line => console.log(line, regex.test(line)));
