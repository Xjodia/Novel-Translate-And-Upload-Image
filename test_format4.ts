import { formatBookStyle } from './src/utils/text/formatting.js';

const text1 = "Chương 284:\n\nLuân Hồi Đạo Đế";
const text2 = "Chương 284: luân hồi đạo đế";
const text3 = "chương 284:    luân hồi Đạo đế";
const text4 = "Chương 284 - luân hồi đạo đế";

console.log(formatBookStyle(text1));
console.log(formatBookStyle(text2));
console.log(formatBookStyle(text3));
console.log(formatBookStyle(text4));
