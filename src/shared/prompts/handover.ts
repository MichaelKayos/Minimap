/**
 * Die erste Nachricht eines Chats, der aus einer fremden Session entsteht (remote-control/07, ADR 0046): der Auftrag
 * des Nutzers, dahinter die gewählten Teile des Verlaufs. Diese schrieb jemand anderes: Bekannte Formen von
 * Geheimnissen sind maskiert, und jede Zeile trägt `> `, damit kein Text aus dem Zitat ausbricht.
 */
import { MAX_PROMPT } from '../contract/values'
import type { Refused } from '../file-problem'
import type { HandoverMaterial, HandoverParts } from '../sessions/session-handover'
import { maskText } from '../util/mask-secrets'
import { clip } from './clip'
import { guardText, USER_TEXT, type GuardRules } from './guards'
import type { PromptTextOf } from './text-of'

/** Höchstens so viele Zeichen je Teil, samt `> `. */
const PART_LIMIT = 24_000
/** Bleibt je Teil weniger übrig, füllt der Auftrag die Nachricht schon aus. */
const PART_MINIMUM = 200

const RULES: GuardRules = { limit: MAX_PROMPT, unit: 'chars', overflow: 'refuse', ...USER_TEXT, allowEmpty: false }

/** Alles, was ein Modell oder eine Anzeige als Zeilenende liest; sonst begänne dahinter eine Zeile ohne `> `. */
const LINE_END = /\r\n|[\n\r\v\f\u0085\u2028\u2029]/

/** Fremder Text mit `\n` je Zeile, ohne Steuerzeichen: Mitten in einem Schlüssel verdeckten sie ihn vor der Maske. */
function plain(text: string): string {
  const guarded = guardText(text.split(LINE_END).join('\n'), {
    limit: Infinity,
    unit: 'chars',
    overflow: 'refuse',
    ...USER_TEXT
  })
  return 'text' in guarded ? guarded.text : ''
}

const quote = (text: string): string =>
  text
    .split('\n')
    .map((line) => `> ${line}`)
    .join('\n')

/** Zitat mit höchstens `limit` Zeichen. Gekürzt wird vor dem Zitieren, damit auch die Marke `[…]` eine Zitatzeile ist. */
function quoted(text: string, limit: number): string {
  for (let room = limit; ; room = Math.floor(room * 0.8)) {
    const result = quote(clip(text, room, 'chars'))
    if (result.length <= limit) return result
  }
}

/** Nur der Auftrag einer ersten Nachricht aus `composeHandover`, ohne die Zitate; jeder andere Text bleibt, wie er ist. */
export function handoverTask(message: string, text: PromptTextOf): string {
  const quotes = message.indexOf(`\n\n${text('handover.frame')}\n\n`)
  return quotes < 0 ? message : message.slice(0, quotes)
}

/** Auftrag und Teile als ein Text unter `MAX_PROMPT`; ohne vorhandene Teile nur der Auftrag. */
export function composeHandover(
  prompt: string,
  parts: HandoverParts,
  material: HandoverMaterial,
  text: PromptTextOf
): { value: string } | Refused<'empty' | 'too-large'> {
  const task = prompt.trim()
  if (!task) return { reason: 'empty' }
  const chosen = [
    { heading: text('handover.ask'), body: parts.ask ? material.ask : '' },
    { heading: text('handover.latest'), body: parts.latest ? material.latest : '' },
    { heading: text('handover.files'), body: parts.files ? material.files.join('\n') : '' }
  ].filter(({ body }) => body)
  const sections = [task]
  if (chosen.length) {
    const frame = text('handover.frame')
    const fixed = chosen.reduce((size, { heading }) => size + heading.length + 3, task.length + frame.length + 2)
    const room = Math.min(PART_LIMIT, Math.floor((MAX_PROMPT - fixed) / chosen.length))
    if (room < PART_MINIMUM) return { reason: 'too-large' }
    // Erst maskieren, dann kürzen: Einen abgeschnittenen Schlüssel erkennt kein Muster mehr.
    sections.push(frame, ...chosen.map(({ heading, body }) => `${heading}\n${quoted(maskText(plain(body)), room)}`))
  }
  const guarded = guardText(sections.join('\n\n'), RULES)
  if ('text' in guarded) return { value: guarded.text }
  return { reason: guarded.reason === 'too-large' ? 'too-large' : 'empty' }
}
