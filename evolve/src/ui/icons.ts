// El çizimi tarzında simgeler (48x48, mürekkep çizgisi + tek renk dolgu).

const I = '#2b2235', S = '#b33a2e', O = '#d9a441', C = '#f2e3c6', G = '#9bc25b', B = '#d9c9a8', PL = '#6b3d5a', W = '#8fc1c9';
const st = `stroke="${I}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

const ICONS: Record<string, string> = {
  // mutasyonlar
  boynuz: `<path d="M14 36 C8 26 8 14 14 6 C16 16 20 24 22 34Z" fill="${B}" ${st}/><path d="M34 36 C40 26 40 14 34 6 C32 16 28 24 26 34Z" fill="${B}" ${st}/><path d="M12 40 H36" ${st}/>`,
  anten: `<path d="M18 40 L14 14" ${st} fill="none"/><path d="M30 40 L34 14" ${st} fill="none"/><circle cx="14" cy="11" r="5" fill="${O}" ${st}/><circle cx="34" cy="11" r="5" fill="${W}" ${st}/><path d="M22 26 l4 -4 l-2 6 l4 -4" ${st} fill="none"/>`,
  goz: `<path d="M5 24 C14 10 34 10 43 24 C34 38 14 38 5 24Z" fill="${B}" ${st}/><circle cx="24" cy="24" r="8" fill="${S}" ${st}/><circle cx="24" cy="24" r="3" fill="${I}"/>`,
  diken: `<path d="M6 40 L12 14 L18 40 L24 8 L30 40 L36 14 L42 40Z" fill="${B}" ${st}/><path d="M4 40 H44" ${st}/>`,
  kanat: `<path d="M24 36 C14 34 6 26 4 10 C12 16 18 16 24 22Z" fill="#c9b8a8" ${st}/><path d="M24 36 C34 34 42 26 44 10 C36 16 30 16 24 22Z" fill="#c9b8a8" ${st}/><path d="M10 18 L18 26 M38 18 L30 26" ${st}/>`,
  kabuk: `<path d="M6 32 C6 16 42 16 42 32Z" fill="${W}" ${st}/><path d="M16 22 L18 32 M24 18 V32 M32 22 L30 32" ${st}/><path d="M4 34 H44" ${st}/>`,
  pence: `<path d="M10 40 C10 26 16 18 22 12" ${st} fill="none"/><path d="M20 42 C22 28 26 20 32 14" ${st} fill="none"/><path d="M30 42 C32 32 36 26 42 22" ${st} fill="none"/><circle cx="22" cy="12" r="2.5" fill="${B}" ${st}/><circle cx="32" cy="14" r="2.5" fill="${B}" ${st}/><circle cx="42" cy="22" r="2.5" fill="${B}" ${st}/>`,
  kiskac: `<path d="M8 30 C4 18 12 6 26 8 L22 18 C16 16 14 22 18 26Z" fill="#a5452c" ${st}/><path d="M18 30 C24 36 36 36 42 26 L32 24 C30 28 24 28 22 26Z" fill="#a5452c" ${st}/>`,
  sarmasik: `<path d="M8 42 C14 30 30 34 26 22 C22 12 34 8 40 6" ${st} fill="none"/><path d="M16 34 c-6 -2 -8 -8 -4 -10 c4 2 6 6 4 10Z" fill="${G}" ${st}/><path d="M28 18 c6 -2 10 2 8 6 c-4 0 -8 -2 -8 -6Z" fill="${G}" ${st}/>`,
  igne: `<path d="M6 40 C14 40 22 34 26 26 L42 6 L30 30 C26 38 18 42 6 40Z" fill="${PL}" ${st}/><circle cx="40" cy="8" r="2" fill="${S}"/>`,
  topuz: `<path d="M6 40 L24 22" ${st}/><circle cx="31" cy="16" r="9" fill="#b8a88a" ${st}/><path d="M31 3 V7 M44 16 H40 M40 7 l-3 3 M40 25 l-3 -3 M22 7 l3 3" ${st}/>`,
  korkuyruk: `<path d="M6 38 C16 40 26 34 30 24" ${st} fill="none"/><path d="M30 24 C26 16 32 8 36 4 C36 12 44 14 42 24 C40 32 30 32 30 24Z" fill="${O}" ${st}/><path d="M35 22 c-2 -4 0 -8 2 -10 c0 4 3 6 2 10Z" fill="${S}"/>`,
  // statlar
  guc: `<path d="M10 38 L30 18 L34 22 L14 42Z" fill="${B}" ${st}/><path d="M28 12 L36 20 L42 6Z" fill="${S}" ${st}/>`,
  ceviklik: `<circle cx="24" cy="26" r="15" fill="${C}" ${st}/><path d="M24 26 L24 15 M24 26 L32 30" ${st}/><path d="M20 6 H28" ${st}/>`,
  yurek: `<path d="M24 41 C8 30 4 20 10 12 C16 6 22 10 24 15 C26 10 32 6 38 12 C44 20 40 30 24 41Z" fill="${S}" ${st}/>`,
  miknatis: `<path d="M12 8 V26 C12 34 18 40 24 40 C30 40 36 34 36 26 V8 H28 V26 C28 30 26 32 24 32 C22 32 20 30 20 26 V8Z" fill="${S}" ${st}/><path d="M12 14 H20 M28 14 H36" ${st}/>`,
  ayak: `<ellipse cx="18" cy="30" rx="7" ry="10" fill="${B}" ${st}/><ellipse cx="32" cy="16" rx="6" ry="9" fill="${B}" ${st}/><path d="M38 34 H46 M40 40 H46" ${st}/>`,
  odak: `<circle cx="24" cy="24" r="16" fill="none" ${st}/><circle cx="24" cy="24" r="8" fill="${O}" ${st}/><path d="M24 2 V10 M24 38 V46 M2 24 H10 M38 24 H46" ${st}/>`,
  // imza saldırılar
  filiz: `<ellipse cx="22" cy="28" rx="9" ry="13" fill="${G}" ${st} transform="rotate(30 22 28)"/><path d="M30 16 C34 8 40 8 44 6" ${st} fill="none"/><path d="M6 36 H14 M4 30 H12" ${st}/>`,
  tosun: `<path d="M6 30 C6 12 42 12 42 30Z" fill="#c56a3f" ${st}/><path d="M14 22 L18 30 M24 18 V30 M34 22 L30 30" ${st}/><path d="M4 36 C14 44 34 44 44 36" ${st} fill="none"/>`,
  kor: `<path d="M24 44 C12 44 8 34 12 24 C14 30 18 30 18 30 C14 18 22 8 28 4 C28 14 38 18 38 30 C38 38 32 44 24 44Z" fill="${O}" ${st}/><path d="M24 40 c-5 0 -7 -6 -3 -12 c2 4 7 4 6 8 c0 2 -1 4 -3 4Z" fill="${S}"/>`,
  sis: `<path d="M8 40 L22 8" ${st}/><path d="M18 42 L32 10" ${st}/><path d="M28 42 L42 14" ${st}/><path d="M4 22 C14 18 34 18 44 26" stroke="#7c5c8f" stroke-width="2" fill="none"/>`,
  saka: `<path d="M24 6 C34 14 36 30 24 42 C12 30 14 14 24 6Z" fill="${O}" ${st}/><path d="M24 10 V42 M24 18 L18 14 M24 24 L16 20 M24 18 L30 14 M24 24 L32 20" ${st}/>`,
  // kaynaklar
  parca: `<path d="M6 28 L18 14 L36 16 L42 30 L26 38Z" fill="#c56a3f" ${st}/><path d="M18 14 L22 26 L42 30 M22 26 L26 38" ${st}/>`,
  cekirdek: `<path d="M24 4 L40 24 L24 44 L8 24Z" fill="${O}" ${st}/><path d="M24 4 L24 44 M8 24 H40" stroke="${I}" stroke-width="2"/>`,
  nar: `<circle cx="24" cy="27" r="15" fill="${S}" ${st}/><path d="M18 12 L20 6 L24 10 L28 6 L30 12" fill="#a5452c" ${st}/>`,
  sandik: `<rect x="6" y="16" width="36" height="24" fill="#8a5a3b" ${st}/><path d="M6 24 H42" ${st}/><rect x="20" y="20" width="8" height="10" fill="${O}" ${st}/>`,
};

export function icon(id: string): string {
  return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">${ICONS[id] ?? `<circle cx="24" cy="24" r="14" fill="${C}" ${st}/>`}</svg>`;
}
