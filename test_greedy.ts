export const parseViNumber = (
  text: string,
  numMap: { [key: string]: number },
): number | null => {
  const tokens = text.toLowerCase().match(/[\p{L}]+|\d+/gu) || [];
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
          return null; // Like "bảy tám", curValue > 0, returns null!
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

const numMap = { một: 1, hai: 2, ba: 3, bốn: 4, năm: 5, sáu: 6, bảy: 7, tám: 8, chín: 9, mười: 10, mươi: 10 };

function splitIntoValidNumbers(tokens: string[]): number[] | null {
  const result: number[] = [];
  let currentGroup: string[] = [];
  
  for (let i = 0; i < tokens.length; i++) {
    currentGroup.push(tokens[i]);
    const val = parseViNumber(currentGroup.join(" "), numMap);
    if (val === null) {
      currentGroup.pop(); 
      if (currentGroup.length > 0) {
        const validVal = parseViNumber(currentGroup.join(" "), numMap);
        if (validVal !== null) {
           result.push(validVal);
        } else {
           return null;
        }
      }
      // Start a new group with the current token (which caused the null)
      // BUT if this token itself is invalid, we return null?
      // "parseViNumber" will check the token.
      currentGroup = [tokens[i]]; 
    }
  }
  
  if (currentGroup.length > 0) {
    const validVal = parseViNumber(currentGroup.join(" "), numMap);
    if (validVal !== null) {
      result.push(validVal);
    } else {
      return null;
    }
  }
  
  return result;
}

console.log("bảy tám: ", splitIntoValidNumbers(["bảy", "tám"]));
console.log("mười sáu mười bảy: ", splitIntoValidNumbers(["mười", "sáu", "mười", "bảy"]));
console.log("một hai: ", splitIntoValidNumbers(["một", "hai"]));
