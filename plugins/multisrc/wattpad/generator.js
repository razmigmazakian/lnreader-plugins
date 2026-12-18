import { readFileSync } from 'node:fs';

export const generateAll = () => {
  const source = readFileSync(
    new URL('../../indonesian/wattpad.ts', import.meta.url),
    'utf8',
  );
  const entry = "new WattpadPlugin('wattpad', 20)";
  if (!source.includes(entry)) {
    throw new Error('Update the English Wattpad entry point');
  }
  return [
    {
      lang: 'English',
      filename: 'Wattpad',
      pluginScript: source.replace(entry, "new WattpadPlugin('wattpadEn', 1)"),
    },
  ];
};
