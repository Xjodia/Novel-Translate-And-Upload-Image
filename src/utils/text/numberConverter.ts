const formatHybridNumberText = (val: number, originalWords: string) => {
  if (val >= 1000 && val % 100 === 0) {
    if (originalWords.includes("vạn")) {
      const van = Math.floor(val / 10000);
      const numNgan = val % 10000;
      if (numNgan === 0) return van + " vạn";
      if (numNgan % 1000 === 0) {
        const ngan = numNgan / 1000;
        return `${van > 0 ? van + " vạn " : ""}${ngan} ngàn`.trim();
      }
    }
    if (originalWords.includes("ức")) {
      const uc = Math.floor(val / 100000000);
      const rem = val % 100000000;
      if (rem === 0) return uc + " ức";
      if (rem % 10000 === 0) {
        return `${uc > 0 ? uc + " ức " : ""}${rem / 10000} vạn`.trim();
      }
    }
    if (originalWords.includes("tỷ") || originalWords.includes("tỉ")) {
      const ty = Math.floor(val / 1000000000);
      const rem = val % 1000000000;
      if (rem === 0) return ty + " tỷ";
      if (rem % 1000000 === 0)
        return `${ty > 0 ? ty + " tỷ " : ""}${rem / 1000000} triệu`.trim();
    }
    if (originalWords.includes("triệu")) {
      const tr = Math.floor(val / 1000000);
      const rem = val % 1000000;
      if (rem === 0) return tr + " triệu";
      if (rem % 1000 === 0) {
        const isNghin = originalWords.includes("nghìn");
        return `${tr > 0 ? tr + " triệu " : ""}${rem / 1000} ${isNghin ? "nghìn" : "ngàn"}`.trim();
      }
    }

    // Default to ngàn / nghìn for >= 1000
    if (val % 1000 === 0) {
      if (originalWords.includes("nghìn")) return val / 1000 + " nghìn";
      return val / 1000 + " ngàn";
    }
  }
  return val.toString();
};

export const convertViNumbersToDigits = (text: string): string => {
  if (!text) return text;
  // Bỏ qua regex chuyển đổi chữ thành số vì thường bị lỗi nhầm đè câu văn thông thường.
  // Giao phó hoàn toàn cho logic dịch thuật của AI phân bổ theo ngữ cảnh tự nhiên.
  return text;
};

const hanVietMap: { [key: number]: string } = {
  1: "nhất",
  2: "nhị",
  3: "tam",
  4: "tứ",
  5: "ngũ",
  6: "lục",
  7: "thất",
  8: "bát",
  9: "cửu",
  10: "thập",
  100: "bách",
  1000: "thiên",
  10000: "vạn",
};

const toHanViet = (
  numStr: string,
  numMap: { [key: string]: number },
): string | null => {
  // Check if it's already a digit
  if (/^\d+$/.test(numStr)) {
    const num = parseInt(numStr, 10);
    if (num > 10 && num !== 100 && num !== 1000 && num !== 10000) return null;
    return convertNumToHanVietStr(num);
  }
  // Try parse as Vi number words
  const val = parseViNumber(numStr.toLowerCase(), numMap);
  if (val !== null) {
    if (val > 10 && val !== 100 && val !== 1000 && val !== 10000) return null;
    return convertNumToHanVietStr(val);
  }
  return null;
};

const convertNumToHanVietStr = (num: number): string | null => {
  if (num <= 0) return null;
  if (num <= 10) return hanVietMap[num];
  if (num < 100) {
    const tens = Math.floor(num / 10);
    const ones = num % 10;
    let res = tens === 1 ? "thập" : hanVietMap[tens] + " thập";
    if (ones > 0) res += " " + hanVietMap[ones];
    return res;
  }
  if (num === 100) return "bách";
  if (num === 1000) return "thiên";
  if (num === 10000) return "vạn";
  return null;
};

export const convertCultivationToHanViet = (text: string): string => {
  if (!text) return text;

  const numMap: { [key: string]: number } = {
    một: 1,
    mốt: 1,
    hai: 2,
    ba: 3,
    bốn: 4,
    tư: 4,
    năm: 5,
    lăm: 5,
    nhăm: 5,
    sáu: 6,
    bảy: 7,
    bẩy: 7,
    tám: 8,
    chín: 9,
    mười: 10,
    mươi: 10,
    chục: 10,
    trăm: 100,
    ngàn: 1000,
    nghìn: 1000,
    vạn: 10000,
  };
  const numKeysStr = Object.keys(numMap).join("|");
  const numRegexStr = `(?:\\d+|(?:(?:(?:${numKeysStr}|lẻ|linh)(?!\\p{L}))\\s*)+)`;

  const unitsList1 = [
    "đoạn",
    "tinh",
    "phẩm",
    "giai",
    "trọng",
    "chuyển",
    "kiếp",
  ]; // Number before unit: "3 đoạn", "7 tinh"

  // Pattern 1: X đến/tới Y unit (e.g. từ 1 đến 10 đoạn)
  const p1Regex = new RegExp(
    `(${numRegexStr})\\s+(đến|tới)\\s+(${numRegexStr})\\s+(${unitsList1.join("|")})(?!\\s+(?:đoạn|đường|thời gian|khoảng cách|lại\\s|nhân|thoại|điệu|cấp|lệ|kỳ|kì|âm|nạn|trước))`,
    "giu",
  );
  let result = text.replace(p1Regex, (match, n1, mid, n2, unit) => {
    const h1 = toHanViet(n1.trim(), numMap);
    const h2 = toHanViet(n2.trim(), numMap);
    if (h1 && h2) return `${h1} ${mid} ${h2} ${unit}`;
    return match;
  });

  // Pattern 2: X unit (e.g. 7 đoạn, mười tinh, 3 tầng)
  const p2Regex = new RegExp(
    `(?<=^|\\s)(?<!thứ\\s)(${numRegexStr})\\s*(${unitsList1.join("|")})(?!\\s+(?:đoạn|đường|thời gian|khoảng cách|lại\\s|nhân|thoại|điệu|cấp|lệ|kỳ|kì|âm|nạn|trước))`,
    "giu",
  );
  result = result.replace(p2Regex, (match, n1, unit) => {
    const h1 = toHanViet(n1.trim(), numMap);
    if (h1) return `${h1} ${unit}`;
    return match;
  });

  // Pattern 3 is removed to prevent converting units like "tầng 4" back into "tầng tứ".

  return result;
};

const parseViNumber = (
  text: string,
  numMap: { [key: string]: number },
): number | null => {
  const tokens: string[] = text.toLowerCase().match(/[\p{L}]+|\d+/gu) || [];
  if (tokens.length === 0) return null;

  let totalValue = 0;
  let groupValue = 0;
  let curValue = 0;
  let hasValidNumber = false;
  let hasUnitMultiplier = false;
  let isVague = false;
  let lastMultiplier = Infinity;

  for (const token of tokens) {
    if (token === "0" || token === "lẻ" || token === "linh") {
      if (token === "0") hasValidNumber = true;
      continue;
    }

    let v = parseInt(token, 10);
    const isDigit = !isNaN(v);
    if (!isDigit) {
      v = numMap[token];
    }

    if (v === undefined) return null;

    hasValidNumber = true;

    if (!isDigit && v === 10) {
      if (10 >= lastMultiplier) return null;
      lastMultiplier = 10;
      hasUnitMultiplier = true;
      if (curValue === 0) curValue = 1;
      curValue *= 10;
      groupValue += curValue;
      curValue = 0;
    } else if (!isDigit && v === 100) {
      if (100 >= lastMultiplier) return null;
      lastMultiplier = 100;
      hasUnitMultiplier = true;
      if (curValue === 0) curValue = 1;
      curValue *= 100;
      groupValue += curValue;
      curValue = 0;
    } else if (!isDigit && v >= 1000) {
      hasUnitMultiplier = true;
      groupValue += curValue;
      if (groupValue === 0) groupValue = 1;
      groupValue *= v;
      totalValue += groupValue;
      groupValue = 0;
      curValue = 0;
      lastMultiplier = Infinity;
    } else {
      // Units 1-9 and Digits
      if (v < 10) {
        if (!isDigit && curValue > 0) {
          return null;
        }
      }
      if (!isDigit && curValue > 0) {
        isVague = true;
      }
      if (
        isDigit &&
        curValue === 0 &&
        groupValue > 0 &&
        groupValue % 10 === 0
      ) {
        curValue += v;
      } else if (isDigit && curValue > 0 && curValue < 10 && v < 10) {
        curValue = curValue * 10 + v;
      } else {
        curValue += v;
      }
    }
  }

  if (isVague && !hasUnitMultiplier) return null;

  groupValue += curValue;
  totalValue += groupValue;

  if (!hasValidNumber) return null;
  return totalValue;
};

const parseHanVietNumber = (text: string): number | null => {
  const tokens: string[] = text.toLowerCase().match(/[\p{L}]+|\d+/gu) || [];
  if (tokens.length === 0) return null;

  const hvMap: Record<string, number> = {
    nhất: 1,
    nhị: 2,
    tam: 3,
    tứ: 4,
    ngũ: 5,
    lục: 6,
    thất: 7,
    bát: 8,
    cửu: 9,
    thập: 10,
    không: 0,
    linh: 0,
    mười: 10,
  };

  let total = 0;
  let current = 0;

  for (const token of tokens) {
    let val = parseInt(token, 10);
    let isDigit = !isNaN(val);

    if (isNaN(val)) {
      val = hvMap[token];
    }

    if (val === undefined) {
      if (token === "bách") {
        if (current === 0) current = 1;
        total += current * 100;
        current = 0;
      } else if (token === "thiên") {
        if (current === 0) current = 1;
        total += current * 1000;
        current = 0;
      } else if (token === "vạn") {
        if (current === 0) current = 1;
        total = (total + current) * 10000;
        current = 0;
      } else {
        return null;
      }
    } else {
      if (val === 10) {
        if (current === 0) current = 1;
        total += current * 10;
        current = 0;
      } else {
        if (isDigit && current > 0 && current < 10) {
          // Hybrid like "thất 12" -> 72, "lục 1" -> 61, "tam 8" -> 38
          total += current * 10;
          current = val % 10;
        } else {
          current += val;
        }
      }
    }
  }
  total += current;
  if (total === 0) {
    if (tokens.includes("không")) return 0;
    return null; // standalone 'linh' shouldn't be parsed as 0 to avoid breaking words like "tinh linh"
  }
  return total;
};

export const convertHanVietLevelsToDigits = (text: string): string => {
  if (!text) return text;
  const hvKeys = [
    "không",
    "linh",
    "nhất",
    "nhị",
    "tam",
    "tứ",
    "ngũ",
    "lục",
    "thất",
    "bát",
    "cửu",
    "thập",
    "bách",
    "thiên",
    "vạn",
  ];
  const viKeys = [
    "một",
    "hai",
    "ba",
    "bốn",
    "tư",
    "năm",
    "lăm",
    "nhăm",
    "sáu",
    "bảy",
    "bẩy",
    "tám",
    "chín",
    "mười",
    "mươi",
    "chục",
    "lẻ",
    "ngàn",
    "nghìn",
  ];
  const allKeys = [...hvKeys, ...viKeys];

  const allKeysStr = allKeys.join("|");
  // Create a regex string that matches one or more of these words or digits
  const regexStr = `(?:(?:(?:${allKeysStr})(?!\\p{L})|\\d+)\\s*)+`;

  // Thêm triệu, tỷ, vạn, cân, mét... vào danh sách đơn vị để parse thành số
  const unitsList = [
    "cấp",
    "bậc",
    "cấp bậc",
    "level",
    "đẳng cấp",
    "tầng",
    "tầng thứ",
    "hạng",
    "giai đoạn thứ",
    "triệu",
    "tỷ",
    "tỉ",
    "ức",
    "vạn",
    "cân",
    "lạng",
    "mét",
    "dặm",
  ];
  const unitRegexStr = unitsList.join("|").replace(/ /g, "\\s+");
  const RegexAvoidEnd = `(?:đường|mạch|đoạn|tinh|phẩm|điểm|chi|phiến|kiêu|tài|tôn|đế|vương|quân|tướng|nhân|tiên|thần|ma|đạo|yêu|quái|thú|tâm|mệnh|địa)`;
  const pattern = new RegExp(
    `(?<=^|[\\s.?!,;:"'\\[\\({<])(${unitRegexStr})\\s+(${regexStr})(?!\\s*${RegexAvoidEnd})`,
    "giu",
  );
  const reversePattern = new RegExp(
    `(?<=^|[\\s.?!,;:"'\\[\\({<])(${regexStr})\\s+(${unitRegexStr})(?!\\s*${RegexAvoidEnd})`,
    "giu",
  );

  const numMap: { [key: string]: number } = {
    một: 1,
    hai: 2,
    ba: 3,
    bốn: 4,
    tư: 4,
    năm: 5,
    lăm: 5,
    nhăm: 5,
    sáu: 6,
    bảy: 7,
    bẩy: 7,
    tám: 8,
    chín: 9,
    mười: 10,
    mươi: 10,
    chục: 10,
    trăm: 100,
    ngàn: 1000,
    nghìn: 1000,
    vạn: 10000,
  };

  let result = text.replace(
    pattern,
    (match, prefix, words, offset, wholeString) => {
      // Prevent converting if it's "trường cấp 1" or inside "năm cấp 3" context
      const beforeContext = wholeString
        .substring(Math.max(0, offset - 20), offset)
        .toLowerCase();
      if (beforeContext.includes("trường") || beforeContext.includes("năm"))
        return match;

      const valStr = words.trim().toLowerCase();
      if (
        prefix.toLowerCase() === "cấp" &&
        (valStr.startsWith("bách") || valStr === "thiết")
      )
        return match;

      // Prevent "vạn năm", "triệu năm" being parsed as "vạn 5", "triệu 5"
      if (
        valStr === "năm" &&
        /^(vạn|triệu|tỷ|tỉ|ức|ngàn|nghìn|trăm)$/i.test(prefix.trim())
      ) {
        return match;
      }

      let val = parseHanVietNumber(words.trim());
      if (val === null) {
        val = parseViNumber(words.trim(), numMap);
      }

      if (val !== null) {
        const trailingSpaces = words.match(/\s*$/)?.[0] || "";
        // Ensure space separates logic from next word if it was squashed eg. "tầng nhấtcần" -> "tầng 1cần"
        const nextChar = wholeString.charAt(offset + match.length);
        const needsSpace =
          nextChar && /[\\p{L}\\p{N}]/u.test(nextChar) && trailingSpaces === ""
            ? " "
            : "";
        return `${prefix} ${val}${trailingSpaces}${needsSpace}`;
      }
      return match;
    },
  );

  result = result.replace(
    reversePattern,
    (match, words, suffix, offset, wholeString) => {
      const valStr = words.trim().toLowerCase();
      if ((suffix.toLowerCase() === "cấp" || suffix.toLowerCase() === "bậc" || suffix.toLowerCase() === "đẳng cấp") && (valStr === "thiên" || valStr === "vạn" || valStr === "bách" || valStr === "nhấtvạn" || valStr === "nhấtthiên" || valStr === "nhấtbách")) {
        return match;
      }

      let val = parseHanVietNumber(words.trim());
      if (val === null) {
        val = parseViNumber(words.trim(), numMap);
      }

      if (val !== null) {
        const trailingSpaces = words.match(/\s*$/)?.[0] || "";
        return `${val} ${suffix}${trailingSpaces}`;
      }
      return match;
    },
  );

  return result;
};
