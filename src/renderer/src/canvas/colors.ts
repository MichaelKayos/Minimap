/** Farben der Canvas: Presets `"1"`–`"6"` je Thema, Hex direkt, alles andere ohne Farbe. */
export type CanvasTheme = 'light' | 'dark'

/** Wie bei Obsidian: Rot, Orange, Gelb, Grün, Cyan, Violett. */
const PRESETS: Record<CanvasTheme, readonly string[]> = {
  dark: ['#fb464c', '#e9973f', '#e0de71', '#44cf6e', '#53dfdd', '#a882ff'],
  light: ['#e03e44', '#d27a1c', '#b3a700', '#1e9e4a', '#1d9e9c', '#7a52d6']
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i

export function presetColor(value: string | undefined, theme: CanvasTheme): string | undefined {
  if (!value) return undefined
  if (/^[1-6]$/.test(value)) return PRESETS[theme][Number(value) - 1]
  return HEX.test(value) ? value : undefined
}
