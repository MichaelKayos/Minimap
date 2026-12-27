/**
 * Die Tokens eines Designsystems (design-systems/03, D2, D10, D20): das
 * Frontmatter seiner `DESIGN.md` im DESIGN.md-Format (wie das `DESIGN.md` im
 * Wurzelordner), nachsichtig gelesen. `name` und `colors` sind Pflicht,
 * `typography`, `spacing`, `rounded` und `components` frei; unbekannte
 * Schlüssel bleiben in der Datei und werden hier übergangen. Ungültig ergibt
 * einen Grund aus geschlossener Menge, nie eine Ausnahme. Das YAML liest der
 * Hauptprozess (`main/studio/design-system-text.ts`); hier kommt das
 * gelesene Objekt an.
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { isRecord } from '../util/as-object'

/** Die Dateien im Ordner eines Designsystems. */
export const DESIGN_FILE = 'DESIGN.md'
export const TOKENS_FILE = 'tokens.css'
export const PREVIEW_FILE = 'preview.html'
/** Der Verweis eines verknüpften Designsystems (D13) auf eine `DESIGN.md` an ihrem Ort. */
export const LINK_FILE = 'link.json'

/** So lang darf der Name eines Designsystems werden (wie bei Prototypen). */
export const MAX_DESIGN_SYSTEM_NAME = 120

/**
 * So viel einer `DESIGN.md` geht in den Prompt der Ideation (design-systems/11,
 * D12): 24 KB in UTF-8-Bytes, genau so viel geht noch. Darüber steht
 * „Designsystem zu groß“ und es entsteht nichts.
 */
export const IDEA_DESIGN_LIMIT_BYTES = 24 * 1024

/** Die Größe für „Designsystem zu groß (n / 24 KB)“: aufgerundet, damit ein Byte zu viel sichtbar über der Grenze liegt. */
export const designKb = (bytes: number): number => Math.ceil(bytes / 1024)

/**
 * Warum die Tokens einer `DESIGN.md` nicht gelten („Tokens ungültig“, D20):
 * - `conflicted`: Git-Konfliktmarken.
 * - `invalid-format`: kein geschlossenes Frontmatter, kaputtes YAML oder kein Objekt.
 * - `missing-name`: `name` fehlt oder ist kein Text.
 * - `missing-colors`: `colors` fehlt.
 * - `invalid-tokens`: ein Token-Abschnitt hat einen falschen Aufbau oder einen unsicheren Wert.
 */
export const DESIGN_REASONS = [
  'conflicted',
  'invalid-format',
  'missing-name',
  'missing-colors',
  'invalid-tokens'
] as const
export type DesignReason = (typeof DESIGN_REASONS)[number]

/** Ein Token-Wert, wie er in die `tokens.css` kommt. */
export type TokenValue = string | number

/** Die Tokens in der Reihenfolge der Datei. */
export interface DesignTokens {
  name: string
  colors: Record<string, TokenValue>
  typography: Record<string, Record<string, TokenValue>>
  spacing: Record<string, TokenValue>
  rounded: Record<string, TokenValue>
  /** Die Komponenten zählen zu den Leitlinien (D17), nicht zu den Tokens. */
  components: Record<string, unknown> | undefined
}

/**
 * Ein Wert darf die CSS-Deklaration nicht verlassen: kein `;`, keine
 * Klammern `{}`, kein `<>` (der Block steht später in `<style>`, D16), kein
 * Backslash, kein Kommentar, kein Zeilenumbruch, Anführungszeichen paarweise.
 */
function safeValue(value: string): boolean {
  if (/[;{}<>\\\r\n]|\/\*|\*\//u.test(value)) return false
  return (value.split('"').length - 1) % 2 === 0 && (value.split("'").length - 1) % 2 === 0
}

const tokenKey = v.pipe(v.string(), v.regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u))
const tokenValue = v.union([
  v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(500), v.check(safeValue)),
  v.pipe(v.number(), v.finite())
])
/** Eine Zuordnung, keine Liste: `v.record` allein nähme auch `['#fff']` als `{ 0: '#fff' }`. */
const map = <const T extends v.GenericSchema>(value: T) =>
  v.pipe(v.custom<Record<string, unknown>>(isRecord), v.record(tokenKey, value))
const flat = map(tokenValue)
const nested = map(map(tokenValue))
const optional = <const T extends v.GenericSchema>(schema: T) => v.optional(v.nullable(schema))

const tokensSchema = v.looseObject({
  colors: flat,
  typography: optional(nested),
  spacing: optional(flat),
  rounded: optional(flat),
  components: optional(v.custom<Record<string, unknown>>(isRecord))
})

const nameSchema = v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(MAX_DESIGN_SYSTEM_NAME))

/** Nur der Name, nachsichtig; `undefined`, wenn er fehlt oder nicht passt. */
export function designNameOf(data: unknown): string | undefined {
  if (!isRecord(data)) return undefined
  const name = v.safeParse(nameSchema, data['name'])
  return name.success ? name.output : undefined
}

/** Die Tokens aus dem gelesenen Frontmatter, oder warum nicht. */
export function designTokensOf(data: unknown): { tokens: DesignTokens } | Refused<DesignReason> {
  if (!isRecord(data)) return { reason: 'invalid-format' }
  const name = v.safeParse(nameSchema, data['name'])
  if (!name.success) return { reason: 'missing-name' }
  if (data['colors'] === undefined || data['colors'] === null) return { reason: 'missing-colors' }
  const parsed = v.safeParse(tokensSchema, data)
  if (!parsed.success) return { reason: 'invalid-tokens' }
  const { colors, typography, spacing, rounded, components } = parsed.output
  return {
    tokens: {
      name: name.output,
      colors,
      typography: typography ?? {},
      spacing: spacing ?? {},
      rounded: rounded ?? {},
      components: components ?? undefined
    }
  }
}

/**
 * Was der `guidance_hash` (D17) abdeckt: der Leitlinientext und `components`,
 * nicht Farben, Schrift, Abstände und Radien. Zeilenenden und Leerraum am Ende
 * zählen nicht, damit ein Wechsel von CRLF zu LF nichts „ändert“.
 */
export function guidanceSource(body: string, components: DesignTokens['components']): string {
  const text = body
    .replace(/\r\n?/gu, '\n')
    .replace(/[ \t]+$/gmu, '')
    .trim()
  return `${JSON.stringify(components ?? null)}\n${text}\n`
}

/** Weicht die `DESIGN.md` im Worktree von der im Ordner des Fensters ab (D22)? Fehlt eine, nicht. */
export function worktreeDiffers(windowText: string | undefined, worktreeText: string | undefined): boolean {
  if (windowText === undefined || worktreeText === undefined) return false
  const lines = (text: string) => text.replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n')
  return lines(windowText) !== lines(worktreeText)
}
