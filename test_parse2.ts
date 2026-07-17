function testConvert(text: string) {
  // Let's implement the logic for `convertViNumbersToDigits`.
  // Here we are creating a more powerful custom string replacer
  
  const numMap: { [key: string]: number } = {
    một: 1, mốt: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, lăm: 5, nhăm: 5,
    sáu: 6, bảy: 7, bẩy: 7, tám: 8, chín: 9, mười: 10, mươi: 10, chục: 10,
    trăm: 100, ngàn: 1000, nghìn: 1000
  };
  
  const parseViNumber = (text: string) => {
    // a mock
    if (text === "tám") return 8;
    if (text === "bảy") return 7;
    if (text === "một") return 1;
    if (text === "hai") return 2;
    if (text === "bảy mươi ba") return 73;
    if (text === "sáu") return 6;
    if (text === "một ngàn chín trăm tám mươi hai") return 1982;
    if (text === "mười sáu") return 16;
    if (text === "mười bảy") return 17;
    return null;
  }
}
