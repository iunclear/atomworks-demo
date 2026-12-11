// Inline vector art keeps preview and downloaded HTML usable offline.
const leaf = (x, y, a, s, c) =>
  `<path d="M0 0 Q-50 -15 -41 -75 Q4 -63 0 0 M0 0 Q-15 -23 -27 -52" transform="translate(${x} ${y}) rotate(${a}) scale(${s})" fill="${c}" stroke="var(--soft)" stroke-width="1.05" opacity=".88"/>`
const twig = (x, y, a, s) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><path d="M0 0Q-2-56 17-125" stroke="var(--soft)" stroke-width="1.4" fill="none"/>${Array.from({ length: 5 }, (_, i) => leaf(4 + i * 2.3, -21 - i * 19, 28, 0.49, 'var(--accent)') + leaf(4 + i * 2.3, -13 - i * 20, 64, 0.46, 'var(--ink)')).join('')}</g>`
const bean = (x, y, a, s) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})"><ellipse rx="7" ry="11" fill="#633c28" stroke="#b48762" stroke-width=".7"/><path d="M-1-9q4 4 1 8t1 9" fill="none" stroke="#c49978" stroke-width="1"/></g>`
export const coffeeArt = `<svg class="art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 415" role="img" aria-label="手绘咖啡杯与植物">
<defs><radialGradient id="ceramic"><stop stop-color="#dfc39c"/><stop offset=".74" stop-color="#e4caa1"/><stop offset="1" stop-color="#b7895d"/></radialGradient><radialGradient id="coffee"><stop stop-color="#bc7148"/><stop offset=".81" stop-color="#99512e"/><stop offset="1" stop-color="#66341d"/></radialGradient><pattern id="papergrain" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".5" fill="#eed4ac" opacity=".18"/><circle cx="5" cy="4" r=".45" fill="#101b15" opacity=".24"/></pattern><filter id="cup-shadow"><feDropShadow dx="4" dy="10" stdDeviation="9" flood-opacity=".32"/></filter></defs>
<rect width="360" height="415" rx="4" fill="var(--ink)"/><rect width="360" height="415" fill="url(#papergrain)"/><path d="M20 20h320v375H20z M26 26h308v363H26z" fill="none" stroke="var(--soft)" opacity=".33" stroke-width=".7"/>
<g opacity=".88">${twig(56, 322, -38, 1.52)}${twig(99, 381, -151, 1.12)}${twig(304, 141, 146, 1.28)}${twig(265, 83, 104, 0.98)}${twig(291, 397, 34, 0.91)}${twig(55, 146, -29, 0.83)}</g>
<g stroke="var(--soft)" opacity=".63" fill="none" stroke-width=".8"><path d="M49 337q61-32 64-111M307 113q-64 25-87 67M258 371q33-28 38-61"/><circle cx="179" cy="210" r="121" stroke-dasharray="1 5"/><circle cx="179" cy="210" r="135" stroke-dasharray="1 8"/></g>
<g filter="url(#cup-shadow)"><circle cx="179" cy="209" r="105" fill="url(#ceramic)" stroke="#f7ddab" stroke-width="1"/><circle cx="179" cy="209" r="94" fill="none" stroke="#f8e1bb" opacity=".75"/><circle cx="179" cy="209" r="89" fill="none" stroke="#bc8c5b" opacity=".55"/><circle cx="178" cy="207" r="76" fill="#a37552" opacity=".65"/>
<path d="M228 179c17-17 44-21 51-3 8 20-11 34-36 31l-5-12c15 1 32-6 28-14-4-9-23-3-31 7z" fill="#eed5a8" stroke="#b68d65" stroke-width="1.4"/><circle cx="179" cy="209" r="67" fill="#fbe2b3" stroke="#8b603e" stroke-width="1.3"/><circle cx="179" cy="209" r="58" fill="url(#coffee)" stroke="#b5784c" stroke-width="2"/>
<g fill="#f9d4a4" opacity=".95" transform="rotate(-20 179 209)"><path d="M180 249c-30-19-51-36-45-51 5-13 22-11 44 5 22-16 40-17 45-4 6 15-15 32-44 50zm0-6c20-14 38-25 37-36-2-10-18-9-37 4-19-13-35-15-37-4-1 11 17 22 37 36z"/><path d="M180 232c-20-13-28-21-24-27 4-6 13-4 24 5 10-9 20-11 24-5 4 6-5 14-24 27zm0-23c-17-11-24-18-20-24 3-5 10-4 20 4 9-8 17-9 20-4 4 6-4 13-20 24zM180 191c-12-8-15-14-12-18 2-4 8-3 12 2 5-5 10-6 13-2 3 4-1 10-13 18z"/><path d="M179 172c-4-6-3-13 1-16 4 4 4 10-1 16zM182 254h-3c-3-31-3-65 0-90h1c-1 35 0 62 2 90z"/></g>
<circle cx="179" cy="209" r="57" fill="url(#papergrain)"/></g>
${[
  [86, 100, 24, 1],
  [99, 83, -33, 0.8],
  [108, 108, 52, 0.76],
  [259, 319, -22, 0.95],
  [275, 329, 25, 0.8],
  [248, 337, 48, 0.65],
  [63, 252, -27, 0.78],
]
  .map((b) => bean(...b))
  .join('')}
<g fill="var(--soft)" opacity=".85" font-size="9" letter-spacing="3" font-family="Georgia,serif"><text x="38" y="46">ORIGIN SERIES</text><text x="228" y="371">SLOW ROAST</text></g></svg>`
export const abstractArt = `<svg class="art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 415" role="img" aria-label="项目封面抽象插图"><rect width="360" height="415" fill="var(--ink)"/><g fill="none" stroke="var(--soft)" opacity=".8"><path d="M20 20h320v375H20z" opacity=".4"/>${Array.from({ length: 21 }, (_, i) => `<ellipse cx="180" cy="203" rx="${36 + i * 3.5}" ry="${134 - i * 2.7}" transform="rotate(${i * 9} 180 203)" stroke-width="${i % 3 === 0 ? 1.4 : 0.65}"/>`).join('')}<circle cx="180" cy="203" r="150" stroke-dasharray="1 8"/></g><circle cx="180" cy="203" r="8" fill="var(--soft)"/></svg>`
