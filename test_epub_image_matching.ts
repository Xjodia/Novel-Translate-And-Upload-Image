import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { analyzeEpubDocument, getEpubMatchScore, normalizeForEpubMatching } from './utils/epubImages.ts';

const samplePath = path.resolve('d:/Entertain/Tools/NovelpiaDownloader/Raw/26-07-2026/chapter0046.html');
const html = fs.readFileSync(samplePath, 'utf8');
const analysis = analyzeEpubDocument(html);

assert.ok(analysis.paragraphs.length >= 3, 'Expected the XHTML to produce multiple text paragraphs');
assert.ok(analysis.imagePositions.length > 0, 'Expected the sample chapter to contain at least one image');
assert.equal(analysis.imagePositions[0]?.src, '../Images/15.png');

const chapterText = `# 46. 난생 처음으로 자지를 만지는 순수한 선생님
“...태오 쌤. 어디 간 거야?”
류세희는 교실들을 돌아다니며 한태오를 찾았다.`;
const score = getEpubMatchScore(chapterText, html);
assert.ok(score >= 4, `Expected a positive match score but got ${score}`);
assert.ok(normalizeForEpubMatching(chapterText).includes(normalizeForEpubMatching(analysis.paragraphs[1] || '')));
console.log(`EPUB image matching regression test passed with score ${score}.`);
