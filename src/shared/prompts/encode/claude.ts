/**
 * Kodierer `claude` (cli-aufrufe/16, ADR 0046): die Zeile für stdin von `claude -p --input-format stream-json`, für
 * den nativen Chat und die abgeschlossene Prüfung.
 *
 * - Je Verweis der Oberfläche ein Textblock mit seinem JSON; ein Verweis mit Inhalt trägt ihn als `text`, ein Skill
 *   seine Anweisung aus `SKILL.md` als `instructions`, ein Bild (Anhang oder Blick) folgt als Block `image` in base64.
 *   `PromptInput` kennt die Felder der Oberfläche (Art, Version, Seite …) nicht, darum kommen die Verweise in ihrer
 *   Reihenfolge neben der Eingabe; Inhalte, Bilder und Anweisungen nimmt der Kodierer der Reihe nach aus der Eingabe.
 * - Der Schutzsatz prüft die ganze Eingabe: Text bis `MAX_PROMPT` Zeichen, sonst `USER_TEXT` (Steuerzeichen außer `\n`
 *   und `\t` entfernt), der ganze Auftrag bis 16 MiB. Höchstens 50 Verweise prüft schon `nativeStart`.
 * - Inhalte des Nutzers gehen als JSON hinaus und werden nie nach Platzhaltern gelesen.
 */
import { MAX_PROMPT } from '../../contract/values'
import type { Refused } from '../../file-problem'
import { imageNameOf, maxContextBytes } from '../../sessions/native-context'
import type { ComposedInput } from '../compose'
import { guardInput, USER_TEXT, type GuardRules } from '../guards'
import type { PromptInput } from '../input'
import type { PromptReason } from '../reasons'
import type { WireReference } from './references'

const RULES: GuardRules = {
  limit: MAX_PROMPT,
  unit: 'chars',
  overflow: 'refuse',
  ...USER_TEXT,
  // Die Messages-API weist einen Textblock nur aus Leerraum ab: hier bleibt ein leerer Text abgelehnt (`empty`).
  allowEmpty: false,
  parts: { references: true, images: true, skills: true },
  contextBytes: maxContextBytes
}

/** base64 ohne `Buffer`: Der Renderer nutzt das Modul auch. */
function base64(bytes: Uint8Array): string {
  let binary = ''
  for (let start = 0; start < bytes.length; start += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000))
  return btoa(binary)
}

type Block = { type: 'text'; text: string } | { type: 'image'; source: object }

const textBlock = (value: unknown): Block => ({ type: 'text', text: JSON.stringify(value) })

type Cursor = { reference: number; image: number; skill: number }

/** Die Blöcke eines Verweises mit seinem Teil aus der Eingabe; fehlt der Teil, ein Grund. */
function blocksOf(ref: WireReference, input: PromptInput, next: Cursor): Block[] | Refused<PromptReason> {
  if (ref.kind === 'skill') {
    const skill = input.skills[next.skill++]
    if (!skill || skill.id !== ref['id']) return { reason: 'invalid-reference' }
    return [textBlock({ ...ref, instructions: skill.instructions })]
  }
  if (imageNameOf(ref) !== undefined) {
    const image = input.images[next.image++]
    if (!image) return { reason: 'invalid-image' }
    const source = { type: 'base64', media_type: 'image/' + image.kind, data: base64(image.bytes) }
    return [textBlock(ref), { type: 'image', source }]
  }
  const item = input.references[next.reference++]
  return item ? [textBlock({ ...ref, text: item.content })] : { reason: 'invalid-reference' }
}

/** Die Blöcke der Verweise in ihrer Reihenfolge; ein Teil der Eingabe ohne seinen Verweis ergibt `unsupported-part`. */
function referenceBlocks(input: PromptInput, references: readonly WireReference[]): Block[] | Refused<PromptReason> {
  const next: Cursor = { reference: 0, image: 0, skill: 0 }
  const blocks: Block[] = []
  for (const ref of references) {
    const own = blocksOf(ref, input, next)
    if ('reason' in own) return own
    blocks.push(...own)
  }
  const used =
    next.reference === input.references.length &&
    next.image === input.images.length &&
    next.skill === input.skills.length
  return used ? blocks : { reason: 'unsupported-part' }
}

/** Die Nachricht des Nutzers als eine Zeile stream-json: Verweise, dann der Text. */
export function claudeMessage(
  sessionId: string,
  input: PromptInput,
  references: readonly WireReference[]
): ComposedInput | Refused<PromptReason> {
  const guarded = guardInput(input, RULES)
  if ('reason' in guarded) return guarded
  const blocks = referenceBlocks(guarded, references)
  if ('reason' in blocks) return blocks
  const content = [...blocks, { type: 'text', text: guarded.text }]
  const message = { type: 'user', session_id: sessionId, parent_tool_use_id: null, message: { role: 'user', content } }
  return { kind: 'stream-json', value: JSON.stringify(message) + '\n' }
}
