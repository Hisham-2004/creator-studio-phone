// One font list for the page and the export worker, so both draw the same letters.
const BN = 'U+0951-0952,U+0964-0965,U+0980-09FE,U+200C-200D,U+20B9,U+25CC', EN = 'U+0000-00FF,U+2000-200B,U+2010-206F,U+2122,U+2212';
export const FAMILIES = ['Baloo Da 2', 'Hind Siliguri', 'Anek Bangla', 'Noto Serif Bengali', 'Atma'];
export async function loadFonts() {
  const set = globalThis.document?.fonts ?? self.fonts;
  await Promise.all([['Baloo Da 2', 'baloo-da-2', [600, 800]], ['Hind Siliguri', 'hind-siliguri', [400, 600]], ['Anek Bangla', 'anek-bangla', [600, 800]], ['Noto Serif Bengali', 'noto-serif-bengali', [600, 800]], ['Atma', 'atma', [600, 700]]].flatMap(([name, file, weights]) => weights.flatMap(w => [['bengali', BN], ['latin', EN]].map(async ([script, range]) => {
    const f = new FontFace(name, `url(${new URL(`../fonts/${file}-${script}-${w}-normal.woff2`, import.meta.url)})`, { weight: String(w), unicodeRange: range });
    await f.load(); set.add(f);
  }))));
}
