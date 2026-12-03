// EvolveArena renk paleti.
// Kural: oyundaki her renk buradan gelir. Parlama yok, degrade yok;
// akşamüstü ışığında boyanmış ahşap/kil bir diorama hissi.

export const P = {
  ink: 0x2b2235,        // kontur ve en koyu gölge (saf siyah hiç yok)
  inkSoft: 0x4a3d52,
  paper: 0xefe4cc,      // arayüz kağıdı
  cream: 0xf2e3c6,
  bone: 0xd9c9a8,
  stone: 0xb8a88a,
  stoneDark: 0x8f8068,
  stoneDeep: 0x6c604f,
  terracotta: 0xc56a3f,
  terracottaDark: 0x9a4e2e,
  rust: 0xa5452c,
  seal: 0xb33a2e,       // mühür kırmızısı
  ochre: 0xd9a441,
  ochreDark: 0xb07f2a,
  wheat: 0xe6c77f,
  sage: 0x7d9a5a,
  sageDark: 0x5f7d48,
  moss: 0x4e6a3c,
  leaf: 0x9bc25b,
  pine: 0x3f5a45,
  teal: 0x3e6e73,
  tealDark: 0x2c4e55,
  water: 0x8fc1c9,
  ice: 0xcfe6ea,
  iceDeep: 0x7fa9b8,
  snow: 0xf4f1ea,
  swamp: 0x5d6b4a,
  swampDark: 0x3f4a36,
  mud: 0x6e5a44,
  ash: 0x5a5250,
  ashDark: 0x3b3536,
  lava: 0xe0532b,
  ember: 0xf29b38,
  plum: 0x6b3d5a,
  plumDark: 0x4a2a40,
  violet: 0x7c5c8f,
  sky: 0xa7c4c9,
  wood: 0x8a5a3b,
  woodDark: 0x5e3d29,
  gold: 0xd9a441,
  white: 0xfaf6ec,
} as const;

export type RegionPalette = {
  bg: number; fog: number; ground: number; groundAlt: number; groundDark: number;
  accent: number; wall: number; wallDark: number; grass: number; flower: number;
  sun: number; sunIntensity: number; hemiSky: number; hemiGround: number;
};

export const REGION_PALETTES: RegionPalette[] = [
  // 0 Çayır Yıkıntısı — akşamüstü, ılık
  { bg: 0xd8c3a0, fog: 0xd8c3a0, ground: P.sage, groundAlt: 0x8aa564, groundDark: P.sageDark, accent: P.terracotta,
    wall: P.stone, wallDark: P.stoneDark, grass: 0x6f8f4c, flower: P.wheat, sun: 0xffe2b0, sunIntensity: 2.4, hemiSky: 0xf3e2c0, hemiGround: 0x55603d },
  // 1 Sisli Bataklık — yeşil-gri, nemli
  { bg: 0x9fa894, fog: 0x9fa894, ground: P.swamp, groundAlt: 0x6a7853, groundDark: P.swampDark, accent: P.ochre,
    wall: 0x8c8a72, wallDark: 0x67664f, grass: 0x56663f, flower: 0xc9b96a, sun: 0xe6e8c8, sunIntensity: 1.7, hemiSky: 0xcfd6bd, hemiGround: 0x3a4233 },
  // 2 Ayaz Geçidi — soğuk, berrak
  { bg: 0xc9d8da, fog: 0xc9d8da, ground: 0xdfe6e2, groundAlt: 0xeef1ec, groundDark: 0xb9c8c8, accent: P.iceDeep,
    wall: 0x9fb0b4, wallDark: 0x7d8f96, grass: 0x9fb4a8, flower: P.ice, sun: 0xfff4e2, sunIntensity: 2.2, hemiSky: 0xe6f0f2, hemiGround: 0x6f8188 },
  // 3 Kül Dağı — kızıl duman
  { bg: 0x7a5a50, fog: 0x7a5a50, ground: P.ash, groundAlt: 0x675d5a, groundDark: P.ashDark, accent: P.lava,
    wall: 0x6c5f5a, wallDark: 0x4a4140, grass: 0x4d4542, flower: P.ember, sun: 0xffb27a, sunIntensity: 2.0, hemiSky: 0xd9a58a, hemiGround: 0x2e2626 },
  // 4 Arena Kalbi — gece, mor taş
  { bg: 0x4a3d5c, fog: 0x4a3d5c, ground: 0x8a7c8f, groundAlt: 0x978a9a, groundDark: 0x6a5d72, accent: P.ochre,
    wall: 0xa39a9f, wallDark: 0x7a7079, grass: 0x6a5d72, flower: P.ochre, sun: 0xe9d6ff, sunIntensity: 1.8, hemiSky: 0xbfb0d6, hemiGround: 0x2f2638 },
];

export function hex(c: number): string {
  return '#' + c.toString(16).padStart(6, '0');
}
