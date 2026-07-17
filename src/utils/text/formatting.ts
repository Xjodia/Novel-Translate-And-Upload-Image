import { UPPER_VI, LOWER_VI } from "./regex";
import {
  convertViNumbersToDigits,
  convertCultivationToHanViet,
  convertHanVietLevelsToDigits,
} from "./numberConverter";

export const toTitleCase = (str: string): string => {
  return str.replace(
    /([\p{L}0-9_]+)(\S*)/gu,
    (match, p1, p2) =>
      p1.charAt(0).toUpperCase() + p1.slice(1).toLowerCase() + p2,
  );
};

export const attemptFormatMergedParagraphs = (
  raw: string,
  translated: string,
): string | null => {
  if (!raw || !translated) return null;
  const rawParas = raw
    .split("\n")
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  // Split translated text into sentences
  const translatedSentences = translated
    .split(/(?<=[.?!”"’»」』】》])\s+(?=\p{Lu}|["'“‘«「『【《])/u)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  // If the number of sentences in translated roughly matches the number of paragraphs in raw
  // This is a simple heuristic. If it matches, we assume each sentence is a paragraph.
  if (
    rawParas.length > 3 &&
    Math.abs(rawParas.length - translatedSentences.length) <= 2
  ) {
    return translatedSentences.join("\n\n");
  }

  return null; // Failed to format locally, need AI re-translation
};

export const splitLongParagraphs = (text: string): string => {
  if (!text) return text;
  const lines = text.split("\n");
  const result = [];
  for (let line of lines) {
    line = line.trim();
    if (line.length > 200) {
      // Split before dialogue: `. “` -> `.\n\n“`
      let splitLine = line.replace(/([.?!])\s+(?=[“"‘«「『【《])/g, "$1\n\n");
      // Split after dialogue: `” A` -> `”\n\n A`
      splitLine = splitLine.replace(
        /([”"’»」』】》])\s+(?=\p{Lu})/gu,
        "$1\n\n",
      );

      const sublines = splitLine.split("\n\n");
      const finalSublines = [];
      for (const sub of sublines) {
        if (sub.length > 300) {
          // Split by sentence if still very long
          const sentences = sub.split(/([.?!])\s+(?=\p{Lu})/u);
          let currentPara = "";
          for (let i = 0; i < sentences.length; i += 2) {
            const sentence = sentences[i] + (sentences[i + 1] || "");
            if (
              currentPara.length + sentence.length > 200 &&
              currentPara.length > 0
            ) {
              finalSublines.push(currentPara.trim());
              currentPara = sentence + " ";
            } else {
              currentPara += sentence + " ";
            }
          }
          if (currentPara.trim()) {
            finalSublines.push(currentPara.trim());
          }
        } else {
          finalSublines.push(sub.trim());
        }
      }
      result.push(finalSublines.join("\n\n"));
    } else {
      result.push(line);
    }
  }
  return result.join("\n\n");
};

export const formatBookStyle = (
  text: string,
  rawText?: string,
  enableTitleFormatting: boolean = true,
  titleFormat: 'colon' | 'dash' | 'newline' | 'bracket' = 'colon',
  enableAutoFormat: boolean = true
): string => {
  if (!text) return text;

  const imgPlaceholders: string[] = [];
  let formatted = text.replace(/\[IMG\s+src="([^"]+)"\]/gi, (match) => {
      imgPlaceholders.push(match);
      return `❰IMG_${imgPlaceholders.length - 1}❱`;
  });

  formatted = formatted.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n");

  // Remove __TITLE_ANCHOR__ tags before applying any parsing
  formatted = formatted.replace(/^__TITLE_ANCHOR__:[ \t]*/gim, "");

  // PRE-PROCESSING: Find and remove erroneous standalone chapter lines directly after a valid chapter title.
  const preLines = formatted.split("\n");
  const preFinalLines = [];
  let foundPreMainTitle = false;
  let preMainTitleIndex = -1;

  for (let i = 0; i < preLines.length; i++) {
    const line = preLines[i];
    if (line.trim().length === 0) {
      preFinalLines.push(line);
      continue;
    }

    const isChapterTitleMatch =
      /^(?:[\s*#\[\]]*)(?:Chương|Ngoại\s*chương|Phụ\s*chương|Phiên\s*ngoại|Tiết|Hồi|Phần|Quyển|Tập)\s+\d+/i.test(
        line.trim(),
      );

    if (isChapterTitleMatch) {
      if (!foundPreMainTitle) {
        foundPreMainTitle = true;
        preMainTitleIndex = preFinalLines.length;
        preFinalLines.push(line);
      } else {
        // If it's literally just "Chương X" without any alphabetic letters (title)
        const isJustChapterNumber =
          /^(?:[\s*#\[\]]*)(?:Chương|Ngoại\s*chương|Phụ\s*chương|Phiên\s*ngoại|Tiết|Hồi|Phần|Quyển|Tập)\s+\d+[\s*#\[\]:.\-]*$/i.test(
            line.trim(),
          );

        // Count how many text lines we have seen since main title
        let linesSinceTitle = 0;
        for (let j = preMainTitleIndex + 1; j < preFinalLines.length; j++) {
          if (preFinalLines[j].trim().length > 0) linesSinceTitle++;
        }

        if (isJustChapterNumber && linesSinceTitle < 5) {
          continue; // Skip erroneous hallucinated chapter number line
        }
        preFinalLines.push(line);
      }
    } else {
      preFinalLines.push(line);
    }
  }
  formatted = preFinalLines.join("\n");

  if (enableTitleFormatting !== false) {
    // Clean up junk before the first title to ensure the title is at the very beginning
    const firstTitleMatch = formatted.match(/^(?:[\s*#\[\]]*)(?:Chương|Ngoại(?:[\s*]+)chương|Phụ(?:[\s*]+)chương|Phiên(?:[\s*]+)ngoại|Tiết|Hồi|Phần|Quyển|Tập(?:[\s*]+)?)[\s*]+\d+/mi);
    if (firstTitleMatch && firstTitleMatch.index !== undefined && firstTitleMatch.index > 0) {
      const junkBefore = formatted.substring(0, firstTitleMatch.index);
      // Only remove if it's relatively short (less than 150 chars) or just whitespace/punctuation
      if (junkBefore.length < 150 || /^[\s\W_]+$/.test(junkBefore)) {
         formatted = formatted.substring(firstTitleMatch.index);
      }
    }

    // Clean up scraper index prefixes like "247. Chương 234" -> "Chương 234"
    formatted = formatted.replace(/^[ \t]*\d+[ \t*#\[\]:.\-]+(?=(?:Chương|Ngoại[ \t]*chương|Phụ[ \t]*chương|Phiên[ \t]*ngoại|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+\d+)/gim, "");

    // Title formatting - Pattern 1: Chương 1: Tiêu đề
    const titleRegex =
      /^([ \t*#\[\]]*(?:.*?[ \t]*[\-:][ \t]*(?=.*?(?:Chương|Ngoại[ \t]*chương|Phụ[ \t]*chương|Phiên[ \t]*ngoại|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+\d+))?)?(Chương|Ngoại[ \t]*chương|Phụ[ \t]*chương|Phiên[ \t]*ngoại|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+(\d+)[ \t*#\[\]:.\-]*[ \t]*(.*?)(?=\n|$)/gim;
    formatted = formatted.replace(titleRegex, (match, prefix, p1, p2, p3) => {
      if (rawText) {
        const rawHasChapter = new RegExp(
          `^(?:[ \\t*#\\[\\]]*(?:.*?[\\-:][ \\t]*)?)(?:Chương|Ngoại\\s*chương|Phụ\\s*chương|Phiên\\s*ngoại|Tiết|Hồi|Phần|Quyển|Tập|第)?[ \\t]*${p2}\\b`,
          "im",
        ).test(rawText);
        if (!rawHasChapter) {
          const rawHasNumber = new RegExp(
            `^(?:[ \\t*#\\[\\]]*(?:.*?[\\-:][ \\t]*)?)${p2}\\b`,
            "im",
          ).test(rawText);
          if (!rawHasNumber) return match;
        }
      }

      let title = p3.replace(/[*#\[\]]/g, "").trim();
      const safePrefix = prefix ? prefix.replace(/[*#\[\]]/g, "").trim() : "";

      if (title.length > 150) {
        // If the title is too long, it's likely a merged paragraph. Don't Title Case the whole thing.
        title = title ? `${title.charAt(0).toUpperCase() + title.slice(1)}` : "";
      } else if (title) {
        const upperCount = (title.match(/\p{Lu}/gu) || []).length;
        const letterCount = (title.match(/\p{L}/gu) || []).length;
        if (letterCount > 5 && upperCount / letterCount > 0.7) {
          title = toTitleCase(title.toLowerCase());
        } else {
          title = toTitleCase(title);
        }
      }

      // Preserve the prefix strictly (e.g. 'Tập 1 - ')
      let parsedP1 = p1 ? toTitleCase(p1) : "Chương";
      const basePrefix = safePrefix ? `${toTitleCase(safePrefix)} ${parsedP1} ${p2}`.replace(/\s+/g, ' ') : `${parsedP1} ${p2}`;
      
      switch (titleFormat) {
          case 'dash':
              return title ? `${basePrefix} — ${title}` : `${basePrefix} —`;
          case 'newline':
              return title ? `${basePrefix}\n${title}` : basePrefix;
          case 'bracket':
              return title ? `[${basePrefix}]: ${title}` : `[${basePrefix}]:`;
          case 'colon':
          default:
              return title ? `${basePrefix}: ${title}` : `${basePrefix}:`;
      }
    });

    // Title formatting - Pattern 2: 1: Tiêu đề -> Chương 1: Tiêu đề
    const numTitleRegex = /^[ \t*#\[\]]*(\d+)[ \t*#\[\]:.\-]+[ \t]*(.*?)(?=\n|$)/gim;
    formatted = formatted.replace(numTitleRegex, (match, p1, p2, offset) => {
      const isFirstLine =
        offset === 0 || formatted.substring(0, offset).trim() === "";

      // ONLY apply number-only title formatting if it's the first line of the file.
      // This prevents "9:00AM" or "400 năm sau" in the middle of the text from becoming "Chương 9: 00AM".
      if (!isFirstLine) return match;

      // Prevent formatting times like 9:00AM
      if (/^\d/.test(p2.trim())) return match;

      if (rawText) {
        const firstRawLine = rawText.trim().split("\n")[0] || "";
        const rawHasChapter = new RegExp(
          `^(?:[\\s*#\\[\\]]*)(?:Chương|Ngoại\\s*chương|Phụ\\s*chương|Phiên\\s*ngoại|Tiết|Hồi|Phần|Quyển|Tập|第)?\\s*${p1}\\b`,
          "i",
        ).test(firstRawLine);
        const rawHasNumber = new RegExp(
          `^(?:[\\s*#\\[\\]]*)${p1}\\b`,
          "i",
        ).test(firstRawLine);
        if (!rawHasChapter && !rawHasNumber) {
          return match;
        }
      }

      let title = p2.replace(/[*#\[\]]/g, "").trim();

      if (title.length > 150) {
        title = title.charAt(0).toUpperCase() + title.slice(1);
      } else if (title) {
        const upperCount = (title.match(/\p{Lu}/gu) || []).length;
        const letterCount = (title.match(/\p{L}/gu) || []).length;
        if (letterCount > 5 && upperCount / letterCount > 0.7) {
          title = toTitleCase(title.toLowerCase());
        } else {
          title = toTitleCase(title);
        }
      }

      const basePrefix = `Chương ${p1}`;
      switch (titleFormat) {
          case 'dash':
              return title ? `${basePrefix} — ${title}` : `${basePrefix} —`;
          case 'newline':
              return title ? `${basePrefix}\n${title}` : basePrefix;
          case 'bracket':
              return title ? `[${basePrefix}]: ${title}` : `[${basePrefix}]:`;
          case 'colon':
          default:
              return title ? `${basePrefix}: ${title}` : `${basePrefix}:`;
      }
    });
  } else {
    // If Title Formatting is OFF, we aggressively prevent AI hallucinations where it merges the content into the title line
    const aggressiveSplitRegex = /^([ \t*#\[\]]*(?:.*?[ \t]*[\-:][ \t]*(?=.*?(?:Chương|Ngoại|Phụ|Phiên|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+\d+))?)?(Chương|Ngoại[ \t]*chương|Phụ[ \t]*chương|Phiên[ \t]*ngoại|Tiết|Hồi|Phần|Quyển|Tập)[ \t]+(\d+)[ \t*#\[\]:.\-]*[ \t]+([A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐ].*?)(?=\n|$)/gim;
    formatted = formatted.replace(aggressiveSplitRegex, (match, prefix, p1, p2, p3) => {
      // If it has substantial text that starts with a capital letter right after the chapter number...
      if (p3 && p3.trim().length > 10) {
        const t = prefix ? `${prefix}${p1} ${p2}` : `${p1} ${p2}`;
        return `${t}\n\n${p3.trim()}`;
      }
      return match;
    });
  }

  if (enableAutoFormat === false) { 
    if (imgPlaceholders.length > 0) {
      formatted = formatted.replace(/❰IMG_(\d+)❱/g, (match, idx) => imgPlaceholders[parseInt(idx, 10)] || match);
    }
    return formatted; 
  }

  // Bracket and quote normalization (Typographics and Standard VN formats)
  formatted = formatted.replace(/[']([^']*)[']/g, '“$1”');
  formatted = formatted.replace(/["]([^"]*)["]/g, '“$1”');
  formatted = formatted.replace(/‘/g, '“').replace(/’/g, '”')
                       .replace(/「/g, '“').replace(/」/g, '”');
  formatted = formatted.replace(/【/g, '[').replace(/】/g, ']');

  formatted = formatted
    .replace(/[*#~=]+/g, "")
    .replace(/(?:-\s*){2,}/g, "")
    .replace(/(?:_\s*){2,}/g, "")
    .replace(/^[ \t]+/gm, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/([.?!])[ \t]*(?=\p{Lu})/gu, "$1 ")
    .replace(/([:,])[ \t]*(?=\p{L})/gu, "$1 ")
    .replace(/([:,])[ \t]*(["'“‘«「『【《])(?=\p{L})/gu, "$1 $2")
    .replace(/[ \t]+([.,?!:;])/g, "$1")
    .replace(/(["'”’»」』】》])[ \t]+([.,?!:;])/g, "$1$2")
    .replace(/([.,?!:;])[ \t]+([”’»」』】》])/g, "$1$2")
    .replace(/([.,?!:;])[ \t]+(["'])(?=[ \t]*$|[ \t]+\p{L})/gu, "$1$2")
    .replace(/([.?!]["'”’»」』】》])[ \t]*(?=\p{L})/gu, "$1 ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n /g, "\n")
    .replace(/ \n/g, "\n")
    .trim();

  // Smart Paragraph Formatter: Merge broken lines if previous line doesn't end with sentence-ending punctuation
  formatted = formatted.replace(/([^.?!\"'”’»」』】》>\]\n])\n+([a-zàáảãạăằắẳẵặngâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ])/g, "$1 $2");

  // Replace typical convert slangs
  formatted = formatted.replace(
    /\b(ta gõ|ta kháo|ta thảo|ngọa tào|ngọa thảo)\b/gi,
    "mẹ kiếp",
  );
  formatted = formatted.replace(/\b(nê mã|ni mã)\b/gi, "chết tiệt");
  formatted = formatted.replace(/\b(ngạnh sinh sinh)\b/gi, "cứ thế");
  formatted = formatted.replace(/\bđều không chỉ\b/gi, "thậm chí còn hơn");
  formatted = formatted.replace(
    /\bkhông có một trong\b/gi,
    "không ai sánh bằng",
  );

  // Custom explicit slang fixes requested by user
  formatted = formatted.replace(/\btamo\b/gi, "bao");
  formatted = formatted.replace(/\btam o\b/gi, "bao");
  formatted = formatted.replace(/\bsúc sinh a(?:,|)\s+đây đều là\b/gi, "đây đều là súc sinh a");
  formatted = formatted.replace(/\bmấy con thịt rồng\b/gi, "thịt mấy con rồng");
  formatted = formatted.replace(/\brồng thịt\b/gi, "thịt rồng");
  formatted = formatted.replace(/\btôm binh cua tướng\b/gi, "binh tôm tướng cua");
  formatted = formatted.replace(/\brất bị thương\b/gi, "bị thương rất nặng");
  formatted = formatted.replace(/\bhoàn toàn\s+0\b/gi, "hoàn toàn không");
  formatted = formatted.replace(/\b0\s+(có|thể|cần|phải|chỉ|quan|cân|để|nghĩ|thấy|nói|làm|hiểu|biết|ngờ|ngừng|dám|muốn)\b/gi, "không $1");

  // Inverted translated terms
  formatted = formatted.replace(/\bcho ta (đâm|đỡ|hủy diệt|phá|cút|chết|giết|bạo|ngừng|quỳ|câm|quỳ xuống|cút ngay|biến|im miệng|đứt|chém|đánh|nuốt)\b/gi, "$1 cho ta");
  formatted = formatted.replace(/\btử đệ\b/gi, "đệ tử");
  formatted = formatted.replace(/\bnhi nữ\b/gi, "nữ nhi");
  
  formatted = formatted.replace(/\b(hai|ba|bốn|năm|sáu|bảy|tám|chín|mười)\s+tộc\s+lão\s+tổ\b/gi, "lão tổ $1 tộc");
  formatted = formatted.replace(/\blời\s+(?:nói\s+)?(?:của\s+)?(.*?)\s+rơi\s+xuống\b/gi, "lời của $1 vừa dứt");
  formatted = formatted.replace(/\b(tiếng|giọng)\s+nói\s+(?:của\s+)?(.*?)\s+rơi\s+xuống\b/gi, "$1 nói của $2 vừa dứt");
  formatted = formatted.replace(/\bbất quá\b/gi, "nhưng");
  formatted = formatted.replace(/\bnương thân\b/gi, "mẫu thân");
  formatted = formatted.replace(/\bsơn xuyên\b/gi, "núi sông");
  formatted = formatted.replace(/\bsơn mạch\b/gi, "đồi núi");
  formatted = formatted.replace(/\bâm thanh rơi xuống\b/gi, "tiếng vừa dứt");
  formatted = formatted.replace(/\bcẩu cấp khiêu tường\b/gi, "chó cùng dứt giậu");
  
  // Remove trailing " a" in questions/exclamations
  formatted = formatted.replace(/\b(ai|nào|thế|sao|đâu|gì|kia|đấy|nhỉ|nhé|thôi|vậy|hả|chứ)\s+a\s*([?!.])/gi, "$1$2");
  formatted = formatted.replace(/\b(không|quá|lắm|thật)\s+a\s*([?!.])/gi, "$1$2");

  // formatted = formatted.replace(/\bhai 10\b/gi, "20");
  // formatted = formatted.replace(/\bba 10\b/gi, "30");
  // formatted = formatted.replace(/\bbốn 10\b/gi, "40");
  // formatted = formatted.replace(/\bnăm 10\b/gi, "50");
  // formatted = formatted.replace(/\bsáu 10\b/gi, "60");
  // formatted = formatted.replace(/\bbảy 10\b/gi, "70");
  // formatted = formatted.replace(/\btám 10\b/gi, "80");
  // formatted = formatted.replace(/\bchín 10\b/gi, "90");
  formatted = formatted.replace(/nhất\s*đường/gi, "một đường");
  formatted = formatted.replace(/mỗi cấp nhất giá/gi, "mỗi cấp một giá");
  formatted = formatted.replace(/mỗi cấp nhất lần/gi, "mỗi cấp một lần");
  formatted = formatted.replace(/cung cấp báchcân/gi, "cung cấp 100 cân");
  formatted = formatted.replace(/báchcân/gi, "100 cân");
  formatted = formatted.replace(/nhất giai nhân/gi, "một giai nhân");
  formatted = formatted.replace(/\bhạng 1000 kiêu\b/gi, "hạng thiên kiêu");
  formatted = formatted.replace(/\bnhất kiếp nạn\b/gi, "một kiếp nạn");
  formatted = formatted.replace(/\bviệc cấp 101\b/gi, "việc cấp bách nhất");
  formatted = formatted.replace(/\bthượng hàng trăm\b/gi, "trên hàng trăm");
  formatted = formatted.replace(
    /\bsinh\s+(?:0|linh)\s+triệu\s+hồi\b/gi,
    "sinh vật triệu hồi",
  );
  formatted = formatted.replace(
    /\b(tầng|bậc|hạng|trọng|cấp)(?:\s+thứ)?\s+thập\s*0\b/gi,
    "$1 100",
  );
  formatted = formatted.replace(
    /\b(tầng|bậc|hạng|trọng)(?:\s+thứ)?\s+bách\b/gi,
    "$1 100",
  );

  // Restore "năm" (year) that was wrongly converted into "5" or "10005" by translation tools or previous passes
  // Fix "Năm 10005 trước" -> "5 vạn năm trước"
  formatted = formatted.replace(/\bNăm\s+10005\s+trước\b/gi, "5 vạn năm trước");
  // Fix "10 vạn 5 trước" -> "10 vạn năm trước", "3 vạn 5 rồi" -> "3 vạn năm rồi", "10 vạn 5" -> "10 vạn năm"
  formatted = formatted.replace(
    /\b(\d+)\s*(vạn|triệu|tỷ|tỉ|ức|ngàn|nghìn|trăm|triệu|tỉ)\s+5(?=\s*(?:trước|sau|nữa|rồi|này|kia|tới|qua|kia|đó|\.|$|[!?.,]))/gi,
    "$1 $2 năm"
  );
  // Fix "1005" interpreted as "1005" from "ngàn năm", we shouldn't have 1005 unless it's rare.
  // Wait, if "hơn ngàn năm" translated as "hơn 1005", we replace "1005" with "ngàn năm"
  formatted = formatted.replace(/\bhơn\s+1005(?!\d)\b/gi, "hơn ngàn năm");
  formatted = formatted.replace(/\bgần\s+1005(?!\d)\b/gi, "gần ngàn năm");
  formatted = formatted.replace(/\bmột\s+1005(?!\d)\b/gi, "một ngàn năm");
  formatted = formatted.replace(/\b([a-zA-ZáàãảạăắằẵẳặâấầẫẩậéèẽẻẹêếềễểệíìĩỉịóòõỏọôốồỗổộơớờỡởợúùũủụưứừữửựýỳỹỷỵđÁÀÃẢẠĂẮẰẴẲẶÂẤẦẪẨẬÉÈẼẺẸÊẾỀỄỂỆÍÌĨỈỊÓÒÕỎỌÔỐỒỖỔỘƠỚỜỠỞỢÚÙŨỦỤƯỨỪỮỬỰÝỲỸỶỴĐ]+)\s+1005\b/gi, (match, prefix) => {
    // Prevent changing year 1005
    if (/năm/i.test(prefix)) return match;
    return `${prefix} ngàn năm`;
  });

  // Common prose corrections where "1" should be "một"
  formatted = formatted.replace(/\b1\s+(chút|ít|lát|lúc|phen|mạch|cái|phần|tiếng|hồi|đời|kiếp|vị|người|tên|con|đạo|vòng|nhóm|nửa)\b/gi, "một $1");
  formatted = formatted.replace(/\bhơn\s+1\s+(chút|ít|lát|lúc|phần)\b/gi, "hơn một $1");


  // Fix AI hallucinating "1 1 trăm", "một 1 trăm", "1 một ngàn" and "1 1 1 1 ngàn"
  formatted = formatted.replace(
    /\b(?:1\s+){2,}(trăm|ngàn|nghìn|vạn|dặm|mét|tầng|bậc|cấp)\b/gi,
    "1 $1",
  );
  formatted = formatted.replace(
    /\b111+\s+(trăm|ngàn|nghìn|vạn|dặm|mét|tầng|bậc|cấp)\b/gi,
    "1 $1",
  ); // Match 111, 1111, 11111 etc, but skip 11
  formatted = formatted.replace(
    /\bmột\s+1\s+(trăm|ngàn|nghìn|vạn|dặm|mét|tầng|bậc|cấp)\b/gi,
    "1 $1",
  );
  formatted = formatted.replace(
    /\b1\s+một\s+(trăm|ngàn|nghìn|vạn|dặm|mét|tầng|bậc|cấp)\b/gi,
    "1 $1",
  );

  // formatted = convertHanVietLevelsToDigits(formatted);
  // formatted = convertCultivationToHanViet(formatted);
  // formatted = convertViNumbersToDigits(formatted);

  /* Fix comma separated mismatches like "hai, 3 ngày" -> "2, 3 ngày"
  formatted = formatted.replace(
    /\b(một|mốt|hai|ba|bốn|tư|năm|lăm|nhăm|sáu|bảy|bẩy|tám|chín|mười|mươi|chục)\s*,\s*(\d+)\b/gi,
    (match, p1, p2) => {
      const numMap: { [key: string]: string } = {
        một: "1",
        mốt: "1",
        hai: "2",
        ba: "3",
        bốn: "4",
        tư: "4",
        năm: "5",
        lăm: "5",
        nhăm: "5",
        sáu: "6",
        bảy: "7",
        bẩy: "7",
        tám: "8",
        chín: "9",
        mười: "10",
        mươi: "10",
        chục: "10",
      };
      const val = numMap[p1.toLowerCase()];
      if (val) {
        return `${val}, ${p2}`;
      }
      return match;
    },
  );

  formatted = formatted.replace(
    /\b(\d+)\s*,\s*(một|mốt|hai|ba|bốn|tư|năm|lăm|nhăm|sáu|bảy|bẩy|tám|chín|mười|mươi|chục)\b/gi,
    (match, p1, p2) => {
      const numMap: { [key: string]: string } = {
        một: "1",
        mốt: "1",
        hai: "2",
        ba: "3",
        bốn: "4",
        tư: "4",
        năm: "5",
        lăm: "5",
        nhăm: "5",
        sáu: "6",
        bảy: "7",
        bẩy: "7",
        tám: "8",
        chín: "9",
        mười: "10",
        mươi: "10",
        chục: "10",
      };
      const val = numMap[p2.toLowerCase()];
      if (val) {
        return `${p1}, ${val}`;
      }
      return match;
    },
  );
  */

  const lines = formatted.split("\n");
  const processedLines = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (line.length > 0) {
      line = line.charAt(0).toUpperCase() + line.slice(1);

      const upperCount = (line.match(/\p{Lu}/gu) || []).length;
      const letterCount = (line.match(/\p{L}/gu) || []).length;

      if (letterCount > 10 && upperCount / letterCount > 0.8) {
        line = line.charAt(0).toUpperCase() + line.slice(1).toLowerCase();
      }

      processedLines.push(line);
    }
  }

  let finalResult = processedLines.join("\n\n");
  if (imgPlaceholders.length > 0) {
    finalResult = finalResult.replace(/❰IMG_(\d+)❱/g, (match, idx) => imgPlaceholders[parseInt(idx, 10)] || match);
  }
  return finalResult;
};

export const fixMergedTitle = (text: string): string => {
  if (!text) return text;

  const lines = text.split("\n");
  let textChanged = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (
      line.length > 10 &&
      /^(?:Chương|Tiết|Hồi|Phần|Quyển|Tập)\s+\d+/i.test(line)
    ) {
      let splitIndex = -1;
      const possibleIndices: number[] = [];
      const searchArea = line.substring(0, 500); // Only search for split points in the first 500 chars

      const patterns = [
        new RegExp(`([.?!”’»」』】》"])\\s+([${UPPER_VI}“‘«「『【《"])`, "g"),
        new RegExp(`(["'”’»」』】》][.?!])\\s+([${UPPER_VI}])`, "g"),
        new RegExp(`([.?!”’»」』】》])([${UPPER_VI}“‘«「『【《])`, "g"),
        new RegExp(`([.?!]["'”’»」』】》]?)([${UPPER_VI}"'“‘«「『【《])`, "g"),
        new RegExp(`([${LOWER_VI}])([${UPPER_VI}])`, "g"),
        new RegExp(`([${LOWER_VI}])([${LOWER_VI}]*(.)\\3{3,})`, "gi"),
        new RegExp(`([\\]\\)”’»」』】》])([${UPPER_VI}${LOWER_VI}])`, "g"),
        new RegExp(`([${UPPER_VI}${LOWER_VI}\\d])([\\[\\(“‘«「『【《])`, "g"),
        new RegExp(`([.?!])\\s+(["'“‘«「『【《])`, "g"),
        new RegExp(
          `([${UPPER_VI}${LOWER_VI}\\d])([”’\\[\\(“‘«「『【《])([${UPPER_VI}])`,
          "g",
        ),
        new RegExp(`([${UPPER_VI}${LOWER_VI}\\d])\\s+(["“‘«「『【《])`, "g"),
      ];

      for (const pattern of patterns) {
        let match;
        while ((match = pattern.exec(searchArea)) !== null) {
          const idx = match.index + match[1].length;
          possibleIndices.push(idx);
        }
      }

      // Handle case where title has no punctuation and is merged with content
      if (searchArea.length > 200) {
        const matchSpace = searchArea.match(
          new RegExp(
            `^(?:Chương|Tiết|Hồi|Phần|Quyển|Tập)\\s+\\d+[^:]*:\\s*.{5,100}?([${LOWER_VI}])\\s+([${UPPER_VI}])`,
          ),
        );
        if (matchSpace && matchSpace.index !== undefined) {
          const splitPos = matchSpace[0].length - matchSpace[2].length - 1;
          possibleIndices.push(splitPos + 1);
        }
      }

      const validIndices = possibleIndices.filter((idx) => {
        const beforeSplit = line.substring(0, idx);
        const quoteCount = (beforeSplit.match(/["“”]/g) || []).length;
        if (quoteCount % 2 !== 0) {
          return false;
        }

        const afterSplit = line.substring(idx, 500).trim();
        const quoteMatch = afterSplit.match(
          /^([“‘«「『【《"'])(.*?)([”’»」』】》"'])/,
        );
        if (quoteMatch) {
          const quoteContent = quoteMatch[2];
          const afterQuote = afterSplit.substring(quoteMatch[0].length).trim();
          if (afterQuote.length > 0 && quoteContent.length < 50) {
            return false;
          }
        }
        return true;
      });

      if (validIndices.length > 0) {
        splitIndex = Math.min(...validIndices);

        const titlePart = line.substring(0, splitIndex).trim();
        let contentPart = line.substring(splitIndex).trim();

        // Check if contentPart looks like a title (short, mostly 1 sentence)
        const isContentPartTitle =
          contentPart.length < 100 &&
          (contentPart.match(/[.?!]/g) || []).length <= 1;

        if (
          titlePart.length < 150 &&
          contentPart.length > 2 &&
          !isContentPartTitle
        ) {
          contentPart =
            contentPart.charAt(0).toUpperCase() + contentPart.slice(1);
          lines[i] = titlePart + "\n\n" + contentPart;
          textChanged = true;
        }
      }
    }
  }

  if (textChanged) {
    text = lines.join("\n");
  }

  return text;
};
