/**
 * Self-hosted web fonts (Inter + Sacramento, Latin subset).
 *
 * Two reasons for hosting them ourselves instead of Google Fonts:
 * 1. Google Fonts is often unreachable from mainland China, so visitors there got the fallback font.
 * 2. The tear transition snapshots the desktop into an image. An image can't load web fonts on its own,
 *    so unless the font data is embedded in the snapshot, text is redrawn in a wider fallback face and
 *    wraps or shifts (the menu bar clock, the headline, icon labels).
 */
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff2?url';
import inter500 from '@fontsource/inter/files/inter-latin-500-normal.woff2?url';
import inter600 from '@fontsource/inter/files/inter-latin-600-normal.woff2?url';
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff2?url';
import sacramento400 from '@fontsource/sacramento/files/sacramento-latin-400-normal.woff2?url';

const FACES: { family: string; weight: number; url: string }[] = [
  { family: 'Inter', weight: 400, url: inter400 },
  { family: 'Inter', weight: 500, url: inter500 },
  { family: 'Inter', weight: 600, url: inter600 },
  { family: 'Inter', weight: 700, url: inter700 },
  { family: 'Sacramento', weight: 400, url: sacramento400 },
];

const face = (f: { family: string; weight: number }, src: string) =>
  `@font-face{font-family:'${f.family}';font-style:normal;font-weight:${f.weight};font-display:swap;src:url(${src}) format('woff2');}`;

/** Register the fonts on the page. Call once at startup. */
export function installFonts() {
  const style = document.createElement('style');
  style.dataset.fonts = '';
  style.textContent = FACES.map((f) => face(f, f.url)).join('\n');
  document.head.appendChild(style);
}

let embedCSS: Promise<string> | null = null;

/** The same @font-face rules with the font data inlined, for the desktop snapshot. Built once and cached. */
export function fontEmbedCSS(): Promise<string> {
  if (!embedCSS) {
    embedCSS = Promise.all(
      FACES.map(async (f) => {
        const blob = await (await fetch(f.url)).blob();
        const data = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result as string);
          r.onerror = reject;
          r.readAsDataURL(blob);
        });
        return face(f, data);
      }),
    )
      .then((rules) => rules.join('\n'))
      .catch(() => {
        embedCSS = null; // try again next time
        return '';
      });
  }
  return embedCSS;
}
