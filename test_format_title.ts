import { formatBookStyle } from './src/utils/text/formatting.js';

const raw1 = "第1章 Tiêu đề";
const trans1 = "**1:** Tiêu đề";
console.log("Test 1:", formatBookStyle(trans1, raw1));

const raw2 = "Chương 2: Tiêu đề";
const trans2 = "##Chương 2:## Tiêu đề";
console.log("Test 2:", formatBookStyle(trans2, raw2));

const raw3 = "Nội dung bình thường";
const trans3 = "1: Nội dung bình thường";
console.log("Test 3:", formatBookStyle(trans3, raw3));

const raw4 = "1: Tiêu đề";
const trans4 = "1: Tiêu đề";
console.log("Test 4:", formatBookStyle(trans4, raw4));
