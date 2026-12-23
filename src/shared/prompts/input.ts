/**
 * Eingabemodell der Prompts (cli-aufrufe/14, ADR 0046): ein Modell für alle Wege, aus Nutzertext, Verweisen (Pfad,
 * Ausschnitt, Inhalt), Bildern (Art, Bytes) und Skills (ID, Anweisung). Die Kodierer je Anbieter übersetzen es in
 * ihren Draht; hier steht nur, was gültig ist. Gelesen mit Valibot, Fehler als Grund, nie als Ausnahme.
 */
import * as v from 'valibot'
import type { Refused } from '../file-problem'
import { skillId } from '../sessions/native-context'
import type { PromptReason } from './reasons'

const IMAGE_KINDS = ['png', 'jpeg', 'webp'] as const
type ImageKind = (typeof IMAGE_KINDS)[number]

/** Die Art nach den ersten Bytes, wie heute beim nativen Chat: PNG, JPEG, WebP; sonst `undefined`. */
export function imageKindOf(bytes: Uint8Array): ImageKind | undefined {
  const starts = (offset: number, ...expected: number[]) =>
    expected.every((byte, index) => bytes[offset + index] === byte)
  if (starts(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'png'
  if (starts(0, 0xff, 0xd8, 0xff)) return 'jpeg'
  // „RIFF“ … „WEBP“
  if (starts(0, 0x52, 0x49, 0x46, 0x46) && starts(8, 0x57, 0x45, 0x42, 0x50)) return 'webp'
  return undefined
}

/** Steuerzeichen: unter U+0020, DEL und C1 (U+007F bis U+009F), wie `app/workflow-prompt.ts`. */
export function isControlCharacter(char: string): boolean {
  const code = char.charCodeAt(0)
  return code < 32 || (code >= 127 && code <= 159)
}

const withoutControls = (text: string) => !Array.from(text).some(isControlCharacter)
const line = v.pipe(v.number(), v.safeInteger(), v.minValue(1))

const reference = v.strictObject({
  path: v.pipe(v.string(), v.nonEmpty(), v.maxLength(1024), v.check(withoutControls)),
  /** Zeilen `from` bis `to`, ab 1; ohne Ausschnitt die ganze Datei. */
  excerpt: v.optional(
    v.pipe(
      v.strictObject({ from: line, to: line }),
      v.check(({ from, to }) => from <= to)
    )
  ),
  content: v.pipe(
    v.string(),
    v.check((text) => !text.includes('\0'))
  )
})

const image = v.pipe(
  v.strictObject({ kind: v.picklist(IMAGE_KINDS), bytes: v.instance(Uint8Array) }),
  v.check(({ kind, bytes }) => imageKindOf(bytes) === kind)
)

const skill = v.strictObject({ id: skillId, instructions: v.pipe(v.string(), v.nonEmpty()) })

const promptInput = v.strictObject({
  text: v.string(),
  references: v.array(reference),
  images: v.array(image),
  skills: v.array(skill)
})

export type PromptInput = v.InferOutput<typeof promptInput>

type InputReason = Extract<PromptReason, 'unsupported-part' | 'invalid-reference' | 'invalid-image'>

/** Der Grund zum ersten Fehler: Verweise und Skills `invalid-reference`, Bilder `invalid-image`, sonst die Form. */
function reasonOf(part: unknown): InputReason {
  if (part === 'references' || part === 'skills') return 'invalid-reference'
  if (part === 'images') return 'invalid-image'
  return 'unsupported-part'
}

/** Liest eine Eingabe; ein ungültiger Teil ergibt seinen Grund, eine Eingabe in anderer Form `unsupported-part`. */
export function readPromptInput(value: unknown): PromptInput | Refused<InputReason> {
  const read = v.safeParse(promptInput, value)
  if (read.success) return read.output
  const issue = read.issues[0]
  // Ein Fehler in einem Teil hat einen Pfad unter dem Teil; ein fehlender oder fremder Teil liegt auf seiner Ebene.
  const inPart = (issue.path?.length ?? 0) > 1
  return { reason: inPart ? reasonOf(issue.path?.[0]?.key) : 'unsupported-part' }
}
