import { processText } from './src/utils/text/index';
const txt1 = "5 vạn năm trước";
const txt2 = "10 vạn năm trước";
const txt3 = "5 vạn năm nữa";
const txt4 = "10 vạn năm";
const txt5 = "3 vạn năm rồi";
const txt6 = "Năm 10005 trước";
const state = {
  settings: {
    cleanJunkContent: true,
    standardizeNumbers: true,
    formatBookStyle: true,
    fixMergedParagraphs: true,
  }
};
console.log(processText(txt1, state.settings, "vi"));
console.log(processText(txt2, state.settings, "vi"));
console.log(processText(txt3, state.settings, "vi"));
console.log(processText(txt4, state.settings, "vi"));
console.log(processText(txt5, state.settings, "vi"));
console.log(processText(txt6, state.settings, "vi"));
