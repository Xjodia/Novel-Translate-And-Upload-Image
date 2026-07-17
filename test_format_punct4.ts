import { formatBookStyle } from './src/utils/text/formatting.js';

const raw3 = `quá." Hắn`;
const raw4 = `quá."Hắn`;
const raw5 = `quá. " Hắn`;
console.log("Test 3:", formatBookStyle(raw3));
console.log("Test 4:", formatBookStyle(raw4));
console.log("Test 5:", formatBookStyle(raw5));
