import { formatBookStyle } from './src/utils/text/formatting.js';

const raw1 = "Nội dung bình thường";
const trans1 = "Chương 1: Nội dung bình thường";
console.log("Test 1:", formatBookStyle(trans1, raw1));

const raw2 = "Chương 1: Tiêu đề";
const trans2 = "Chương 1: Tiêu đề";
console.log("Test 2:", formatBookStyle(trans2, raw2));
