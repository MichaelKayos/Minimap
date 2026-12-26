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

/** Nur der Auftrag einer ersten Nachricht aus `composeHandover` oder `composeBranch`, ohne die Zitate; jeder andere Text bleibt, wie er ist. */
export function handoverTask(message: string, text: PromptTextOf): string {
  for (const id of ['handover.frame', 'branch.frame'] as const) {
    const quotes = message.indexOf(`\n\n${text(id)}\n\n`)
    if (quotes >= 0) return message.slice(0, quotes)
  }
  return message
}

/** Höchstens so viele Zeichen des Gesprächs bekommt ein Zweig mit, samt `> `. */
const TALK_LIMIT = 60_000

/** Ein Chat, den ein Zweig kennt: sein Titel und was darin gesagt wurde, in der Folge des Gesprächs. */
interface BranchTalk {
  title: string
  said: readonly { own: boolean; text: string }[]
}

/** So lang wird die Überschrift eines Chats höchstens. */
const TITLE_LIMIT = 80
const CUT = '> […]'
/** Zwischen zwei Blöcken steht eine leere Zitatzeile. */
const GAP = 3
const sizeOf = (blocks: readonly string[]): number => blocks.reduce((size, block) => size + block.length + GAP, 0)

/** Die letzten Blöcke, die in `room` Zeichen passen, und davor die Marke, wenn etwas fehlt. */
function latest(blocks: readonly string[], room: number): string[] {
  if (sizeOf(blocks) <= room) return [...blocks]
  let left = room - CUT.length - GAP
  const kept: string[] = []
  for (const block of blocks.toReversed()) {
    if (block.length + GAP > left) {
      if (!kept.length) kept.unshift(quoted(block.replaceAll(/^> /gm, ''), left - GAP))
      break
    }
    kept.unshift(block)
    left -= block.length + GAP
  }
  return [CUT, ...kept]
}

/** Jeder Chat bekommt gleich viel Platz; was ein kurzer übrig lässt, teilen sich die längeren. */
function shared(parts: readonly { title: string; lines: string[] }[], room: number): string[] {
  const found = new Map<object, string[]>()
  let left = room
  const bySize = parts.toSorted((a, b) => sizeOf(a.lines) - sizeOf(b.lines))
  for (const [at, part] of bySize.entries()) {
    const own = Math.floor(left / (parts.length - at)) - part.title.length - GAP
    const blocks = [part.title, ...latest(part.lines, own)]
    found.set(part, blocks)
    left -= sizeOf(blocks)
  }
  return parts.flatMap((part) => found.get(part) ?? [])
}

/**
 * Die erste Nachricht eines Zweigs (remote-control/67): der Auftrag, dahinter das Gespräch bis dahin als Zitat. Passt es
 * nicht ganz, fehlt der Anfang; das Letzte ist das, woran der Auftrag anknüpft. `merged`: Der Auftrag führt mehrere
 * Zweige zusammen; dann bekommt jeder Chat seinen Anteil am Platz und behält seinen Titel.
 */
export function composeBranch(
  prompt: string,
  talks: readonly BranchTalk[],
  text: PromptTextOf,
  merged = false
): { value: string } | Refused<'empty' | 'too-large'> {
  const task = prompt.trim()
  if (!task) return { reason: 'empty' }
  const parts = talks.flatMap(({ title, said }) => {
    if (!said.length) return []
    const lines = said.map(({ own, text: words }) => {
      const speaker = text(own ? 'branch.user' : 'branch.agent')
      return quote(`${speaker} ${maskText(plain(words)).trim()}`)
    })
    return [{ title: quote(`# ${clip(maskText(plain(title)).split('\n', 1)[0] ?? '', TITLE_LIMIT, 'chars')}`), lines }]
  })
  const frame = text('branch.frame')
  const room = Math.min(TALK_LIMIT, MAX_PROMPT - task.length - frame.length - 4)
  if (parts.length && room < PART_MINIMUM * (merged ? parts.length : 1)) return { reason: 'too-large' }
  const kept = merged
    ? shared(parts, room)
    : latest(
        parts.flatMap(({ title, lines }) => [title, ...lines]),
        room
      )
  const guarded = guardText([task, ...(kept.length ? [frame, kept.join('\n>\n')] : [])].join('\n\n'), RULES)
  if ('text' in guarded) return { value: guarded.text }
  return { reason: guarded.reason === 'too-large' ? 'too-large' : 'empty' }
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
