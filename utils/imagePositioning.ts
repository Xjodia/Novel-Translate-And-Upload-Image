const INVISIBLE_CHARACTERS = /[\u200B-\u200D\uFEFF]/g;
const IMAGE_TAG_LINE = /^\s*\[IMG\s+src="[^"]+"\]\s*$/i;

export const isImageAlignmentLine = (line: string): boolean => {
    const visible = line.replace(INVISIBLE_CHARACTERS, '').trim();
    return visible.length > 0 && !IMAGE_TAG_LINE.test(visible);
};

const getAlignmentParagraphs = (content: string): string[] =>
    content
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map(line => line.replace(INVISIBLE_CHARACTERS, '').trim())
        .filter(line => line.length > 0 && !IMAGE_TAG_LINE.test(line));

const countLettersAndNumbers = (text: string): number =>
    (text.match(/[\p{L}\p{N}]/gu) || []).length;

const startsAsDialogue = (text: string): boolean =>
    /^[“"'「『《〈【\[]/.test(text);

/**
 * Aligns ordered source paragraphs with their translation.
 *
 * Translation can merge or split paragraphs, so a single global line-count
 * ratio is not reliable. This dynamic-programming alignment supports 1:1,
 * merged, split, and skipped paragraphs while using language-independent
 * signals (relative length and dialogue structure).
 *
 * The returned array maps a source boundary to a translated boundary:
 * result[n] is the number of translated paragraphs that belong before an
 * image located after n source paragraphs.
 */
export const alignParagraphBoundaries = (
    sourceContent: string,
    translatedContent: string
): number[] => {
    const source = getAlignmentParagraphs(sourceContent);
    const translated = getAlignmentParagraphs(translatedContent);
    const sourceCount = source.length;
    const translatedCount = translated.length;

    if (sourceCount === 0) return [0];
    if (translatedCount === 0) return new Array(sourceCount + 1).fill(0);

    const sourceLengths = source.map(countLettersAndNumbers);
    const translatedLengths = translated.map(countLettersAndNumbers);
    const sourceTotal = sourceLengths.reduce((sum, value) => sum + value, 0);
    const translatedTotal = translatedLengths.reduce((sum, value) => sum + value, 0);
    const languageLengthRatio = sourceTotal > 0 ? translatedTotal / sourceTotal : 1;

    const costs: number[][] = Array.from(
        { length: sourceCount + 1 },
        () => new Array(translatedCount + 1).fill(Number.POSITIVE_INFINITY)
    );
    const previous: Array<Array<[number, number, number, number] | undefined>> =
        Array.from({ length: sourceCount + 1 }, () => new Array(translatedCount + 1));

    costs[0][0] = 0;
    const transitions: Array<[number, number, number]> = [
        [1, 1, 0],
        [1, 2, 0.32],
        [2, 1, 0.32],
        [2, 2, 0.45],
        [1, 3, 0.70],
        [3, 1, 0.70],
        [1, 0, 1.60],
        [0, 1, 1.60],
    ];

    for (let sourceIndex = 0; sourceIndex <= sourceCount; sourceIndex++) {
        for (let translatedIndex = 0; translatedIndex <= translatedCount; translatedIndex++) {
            const currentCost = costs[sourceIndex][translatedIndex];
            if (!Number.isFinite(currentCost)) continue;

            for (const [sourceStep, translatedStep, transitionPenalty] of transitions) {
                const nextSource = sourceIndex + sourceStep;
                const nextTranslated = translatedIndex + translatedStep;
                if (nextSource > sourceCount || nextTranslated > translatedCount) continue;

                let stepCost = transitionPenalty;
                if (sourceStep > 0 && translatedStep > 0) {
                    let sourceLength = 0;
                    let translatedLength = 0;
                    for (let i = sourceIndex; i < nextSource; i++) sourceLength += sourceLengths[i];
                    for (let i = translatedIndex; i < nextTranslated; i++) translatedLength += translatedLengths[i];

                    stepCost += Math.abs(
                        Math.log((translatedLength + 4) / ((sourceLength + 4) * languageLengthRatio))
                    );

                    if (
                        startsAsDialogue(source[sourceIndex]) !==
                        startsAsDialogue(translated[translatedIndex])
                    ) {
                        stepCost += 0.45;
                    }
                }

                const nextCost = currentCost + stepCost;
                if (nextCost < costs[nextSource][nextTranslated]) {
                    costs[nextSource][nextTranslated] = nextCost;
                    previous[nextSource][nextTranslated] = [
                        sourceIndex,
                        translatedIndex,
                        sourceStep,
                        translatedStep,
                    ];
                }
            }
        }
    }

    const boundaries = new Array<number>(sourceCount + 1);
    boundaries[sourceCount] = translatedCount;
    let sourceIndex = sourceCount;
    let translatedIndex = translatedCount;

    while (sourceIndex > 0 || translatedIndex > 0) {
        const step = previous[sourceIndex][translatedIndex];
        if (!step) {
            // The skip transitions make this unreachable in normal use.
            for (let i = 0; i <= sourceCount; i++) {
                boundaries[i] = Math.round((i / sourceCount) * translatedCount);
            }
            return boundaries;
        }

        const [previousSource, previousTranslated, sourceStep, translatedStep] = step;
        if (sourceStep > 0) {
            for (let offset = 1; offset <= sourceStep; offset++) {
                boundaries[previousSource + offset] =
                    previousTranslated + Math.round((translatedStep * offset) / sourceStep);
            }
        }
        sourceIndex = previousSource;
        translatedIndex = previousTranslated;
    }

    boundaries[0] = 0;
    return boundaries;
};

