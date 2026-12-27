/**
 * Die `tokens.css` eines Designsystems (D10, D16): deterministisch aus den
 * Tokens seiner `DESIGN.md`, als `--ds-*`-Variablen unter `:root`. Gleiche
 * Tokens ergeben dieselbe Datei, Byte für Byte; die Reihenfolge ist die der
 * Abschnitte (Farben, Schrift, Abstände, Radien) und darin die der Datei.
 * `components` gehören zu den Leitlinien (D17) und kommen nicht hinein.
 */
import type { DesignTokens, TokenValue } from './design-system'

/** Die erste Zeile jeder erzeugten Datei. */
export const TOKENS_HEADER =
  '/* Erzeugt von Minimap aus DESIGN.md. Nicht von Hand ändern: Minimap schreibt diese Datei bei jeder Änderung neu. */'

/** Die erste Zeile des Token-Blocks in einem Prototyp: Dort ersetzt Minimap einen Block, nicht die Datei. */
export const tokenBlockHeader = (designSystem: string): string =>
  `/* Erzeugt von Minimap aus ${designSystem}/DESIGN.md. Nicht von Hand ändern: Minimap ersetzt diesen Block bei jeder Änderung. */`

/** `fontFamily`, `line_height` → `font-family`, `line-height`. */
function kebab(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/gu, '$1-$2')
    .replace(/_/gu, '-')
    .toLowerCase()
}

const line = (name: string, value: TokenValue): string => `  --ds-${name}: ${String(value)};`

const flatLines = (prefix: string, values: Record<string, TokenValue>): string[] =>
  Object.entries(values).map(([key, value]) => line(`${prefix}-${kebab(key)}`, value))

/** Der Text der `tokens.css`, mit LF und Zeilenende am Schluss. */
export function tokensCss(tokens: DesignTokens): string {
  const typography = Object.entries(tokens.typography).flatMap(([style, props]) =>
    flatLines(`typography-${kebab(style)}`, props)
  )
  const lines = [
    ...flatLines('color', tokens.colors),
    ...typography,
    ...flatLines('spacing', tokens.spacing),
    ...flatLines('rounded', tokens.rounded)
  ]
  return `${TOKENS_HEADER}\n:root {\n${lines.map((entry) => `${entry}\n`).join('')}}\n`
}
