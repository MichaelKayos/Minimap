/** Die Farbschemata der Bilder: `light` für Dokumente und Chats, `dark` mit den Farben der App (`tokens.css`). */
import type { SceneTone } from './scene'

export const DIAGRAM_THEMES = ['light', 'dark'] as const
export type DiagramTheme = (typeof DIAGRAM_THEMES)[number]

interface ThemeColors {
  page: string
  box: string
  /** Linien und Pfeile. */
  line: string
  /** Rahmen der Grenzen. */
  boundary: string
  text: string
  muted: string
  assumption: string
  focusFill: string
  /** Text auf einer Fläche in der Farbe `tone.focus`. */
  onFocus: string
  /** Das Wort der Art über dem Namen. */
  tone: Readonly<Record<SceneTone, string>>
  /** Der Rahmen eines Kastens. */
  frame: Readonly<Record<SceneTone, string>>
}

/** Hell wie das Lesethema `light`, dunkel wie die App; Blau steht für Aufbau und Fokus, nie für einen Zustand. */
export const THEME_COLORS: Readonly<Record<DiagramTheme, ThemeColors>> = {
  light: {
    page: '#ffffff',
    box: '#f0f3f8',
    line: '#52617a',
    boundary: '#79879e',
    text: '#202636',
    muted: '#505c6e',
    assumption: '#794000',
    focusFill: '#dfe8f8',
    onFocus: '#ffffff',
    tone: { focus: '#2954a2', person: '#6a46a6', system: '#505c6e', inner: '#2954a2' },
    frame: { focus: '#2954a2', person: '#8f72c4', system: '#a9b4c5', inner: '#8aa5d3' }
  },
  dark: {
    page: '#111419',
    box: '#1a1f27',
    line: '#a4afbf',
    boundary: '#53647d',
    text: '#ebeff5',
    muted: '#a4afbf',
    assumption: '#f0bf78',
    focusFill: '#23344e',
    onFocus: '#17233a',
    tone: { focus: '#b7ceff', person: '#c6b0ec', system: '#a4afbf', inner: '#b7ceff' },
    frame: { focus: '#b7ceff', person: '#8f7cb5', system: '#53647d', inner: '#7896ca' }
  }
}

/** Eine Schrift, die auf jedem System da ist; das Bild lädt keine nach. */
export const DIAGRAM_FONT = "'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif"

/** Für Technik und Stellen im Projekt. */
export const DIAGRAM_MONO = "'Cascadia Mono', Consolas, Menlo, monospace"

export const escapeXml = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
