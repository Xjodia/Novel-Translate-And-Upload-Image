const fs = require('fs');
const files = [
    'hooks/useAppHandlers.ts',
    'hooks/useAutomation.ts',
    'hooks/useSmartFix.ts',
    'hooks/useTitleNormalizer.ts',
    'hooks/useTranslator.ts',
    'services/workflows/translator.ts',
    'utils/fileHelpers.ts'
];
files.forEach(f => {
    if (!fs.existsSync(f)) return;
    let content = fs.readFileSync(f, 'utf8');
    
    // Hardcode replacement for specific files because regex is tricky
    if (f.includes('hooks/useAppHandlers') || f.includes('hooks/useAutomation') || f.includes('hooks/useSmartFix') || f.includes('hooks/useTitleNormalizer') || f.includes('hooks/useTranslator')) {
        content = content.replace(/formatBookStyle\(([^,\)]+),\s*([^,\)]+),\s*core\.storyInfo\?\.enableTitleFormatting !== false\)/g, "formatBookStyle($1, $2, core.storyInfo?.enableTitleFormatting !== false, core.storyInfo?.titleFormat)");
    } else if (f.includes('services/workflows/translator.ts')) {
        content = content.replace(/formatBookStyle\(([^,\)]+),\s*([^,\)]+),\s*storyInfo\?\.enableTitleFormatting !== false\)/g, "formatBookStyle($1, $2, storyInfo?.enableTitleFormatting !== false, storyInfo?.titleFormat)");
    } else if (f.includes('utils/fileHelpers.ts')) {
        content = content.replace(/formatBookStyle\(clean,\s*undefined,\s*enableTitleFormatting\)/g, "formatBookStyle(clean, undefined, enableTitleFormatting, info?.titleFormat)");
    }
    fs.writeFileSync(f, content);
});
console.log('done');
