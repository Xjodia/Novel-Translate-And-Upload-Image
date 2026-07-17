const regex = /^(?:第\s*[0-9０-９零一二三四五六七八九十百千]+\s*[章話節回幕卷]|卷\s*[0-9０-９]+).*$/m;

const lines = [
  '第1章當鋪郎君與舊朝太子',
  '第2章奇怪的搜查',
  '第3章爾卜爾筮，體無咎言',
  '第103章終極命格，仙王歸位（大結局）'
];

lines.forEach(line => console.log(line, regex.test(line)));
