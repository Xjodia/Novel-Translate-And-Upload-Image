import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { FileItem, FileStatus, StoryInfo } from './types';
import { generateEpub } from './utils/fileHelpers';
import { findEpubResourceEntry } from './utils/epubImages';

const entries = {
    'OEBPS/Images/11.png': { marker: 'wrong-11' },
    'OEBPS/Images/1.png': { marker: 'correct-1' },
};
const selected = findEpubResourceEntry(
    entries,
    'OEBPS/Text/ch1.xhtml',
    '../Images/1.png'
);
assert.equal(selected?.[0], 'OEBPS/Images/1.png');
assert.equal(selected?.[1].marker, 'correct-1');

const makeFile = (id: string, chapter: number, base64Data: string): FileItem => ({
    id,
    name: `00${chapter} Chương ${chapter}`,
    content: `Chương ${chapter}: Test\nRaw`,
    translatedContent:
        `Chương ${chapter}: Test\nNội dung ${chapter}\n[IMG src="1.png"]\nKết`,
    status: FileStatus.COMPLETED,
    retryCount: 0,
    originalCharCount: 10,
    remainingRawCharCount: 0,
    images: { '1.png': `data:image/png;base64,${base64Data}` },
});

const storyInfo: StoryInfo = {
    title: 'Image collision test',
    author: 'Codex',
    languages: ['Tiếng Việt'],
    genres: [],
    mcPersonality: [],
    worldSetting: [],
    sectFlow: [],
    enableTitleFormatting: false,
    enableAutoFormat: false,
};

const blob = await generateEpub(
    [
        {
            ...makeFile('chapter-a', 1, 'QUFBQQ=='),
            translatedContent:
                'Chương 1: Test\nNội dung 1\n[IMG src="20.png"]\nKết',
            images: { '20.png': 'data:image/png;base64,QUFBQQ==' },
        },
        makeFile('chapter-b', 2, 'QkJCQg=='),
        makeFile('chapter-c', 3, 'Q0NDQw=='),
    ],
    storyInfo,
    null
);
const zip = await JSZip.loadAsync(await blob.arrayBuffer());
const imageNames = Object.keys(zip.files).filter(
    name => name.startsWith('OEBPS/Images/') && !zip.files[name].dir
);
const chapter1 = await zip.file('OEBPS/Text/ch1.xhtml')!.async('string');
const chapter2 = await zip.file('OEBPS/Text/ch2.xhtml')!.async('string');
const chapter3 = await zip.file('OEBPS/Text/ch3.xhtml')!.async('string');
const manifest = await zip.file('OEBPS/content.opf')!.async('string');
const exported20Data = await zip.file('OEBPS/Images/20.png')!.async('base64');

assert.ok(imageNames.includes('OEBPS/Images/20.png'));
assert.ok(chapter1.includes('../Images/20.png'));
assert.ok(manifest.includes('href="Images/20.png"'));
assert.equal(exported20Data, 'QUFBQQ==');
assert.ok(imageNames.includes('OEBPS/Images/1.png'));
assert.ok(imageNames.includes('OEBPS/Images/chapter-3/1.png'));
assert.ok(chapter2.includes('../Images/1.png'));
assert.ok(chapter3.includes('../Images/chapter-3/1.png'));
assert.equal(
    imageNames.some(name => /\/(?:3|10)\.png$/.test(name)),
    false,
    '20.png must never be numerically renamed'
);

console.log('EPUB image path regression tests passed.');
