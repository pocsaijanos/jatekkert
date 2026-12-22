/**
 * Az app összes színe egy helyen (papírkivágás-stílus): sötét, rétegzett háttér és világos figurák.
 * A kontrasztot a világos–sötét rétegek adják, nem körvonal. A `palette.spec.ts` minden használt
 * párra ellenőrzi a WCAG 2.1 AA küszöböt, így egy színmódosítás a CI-ban bukik el, nem az iPaden.
 */
export const PALETTE = {
  ink: 0x22302f,
  // Háttérrétegek hátulról előre.
  sky: 0x17404d,
  hillFar: 0x1d4f57,
  hillMid: 0x215a52,
  ground: 0x1a4a40,
  moon: 0x2a5f6c,
  // Világos papírok (figurák).
  cream: 0xfbf1dc,
  creamShade: 0xeeddbd,
  honey: 0xf4bd4f,
  coral: 0xf79678,
  pink: 0xf7b5c4,
  tan: 0xe3ad76,
  tanShade: 0xd69c62,
  lilac: 0xcfaed0,
  leaf: 0x86c584,
  leafLight: 0xa6d99a,
  mist: 0x9fc4c6,
  // Kis részletek világos papíron.
  red: 0xc4321f,
  brown: 0x7d4f27,
  mouth: 0x8a3340,
  // Felületek (szülői oldal, gombok).
  action: 0x23664e,
  muted: 0x57605a,
  line: 0x7b857d,
} as const;

export type ColorName = keyof typeof PALETTE;

export const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** A paletta CSS-változóként (`--jk-ink`, `--jk-hill-far`…), hogy a stíluslapok is ebből éljenek. */
export function applyPalette(root: HTMLElement): void {
  for (const [name, color] of Object.entries(PALETTE)) {
    const kebab = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    root.style.setProperty(`--jk-${kebab}`, css(color));
  }
}
