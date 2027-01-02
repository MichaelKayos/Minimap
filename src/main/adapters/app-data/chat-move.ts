/**
 * Der Umzug der Chats aus der gemeinsamen Datei in je eine eigene (remote-control/375). Umgezogen ist erst, was
 * zurückgelesen und verglichen ist; bis der Stand geschrieben ist, gilt der alte Bestand. Er bleibt danach als Sicherung.
 */
import { teamFileIn } from './chat-team-failures'
import { createHash } from 'node:crypto'
import { isUnattended } from '../../../shared/sessions/native-values'
import type { ChatFiles } from '../../ports/chat-files'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { StoredChatNotice, NativeEntry } from '../../ports/native-history'
import { continues, hasSameDetails, isSameChat } from './chat-compare'
import { writeStand, type Stand } from './chat-stand'
import { chatName, endName, idOf, isOwnName, readChat, SLOTS, wholeName, wholeParts, type ReadChat } from './chat-text'
import { joinedHistory } from './native-history-text'
import type { OldChat } from './old-history'

export type Chats = Map<string, ReadChat>
const FAILED = { reason: 'storage' } as const

const eventsIn = (turns: NativeEntry['conversation']['history']): number =>
  turns.reduce((sum, { events }) => sum + events.length, 0)

/** Schreibt einen Chat ganz und liest ihn wieder: `value` heißt, dass genau das auf der Platte steht und lesbar ist. */
function placeChat(files: ChatFiles, entry: NativeEntry, through: number): NativeReply<ReadChat> {
  const chat = chatName(idOf(entry))
  const text = [...wholeParts(entry, through)()].join('')
  const written = files.write(wholeName(chat), text)
  if ('reason' in written) return written
  const back = files.read(wholeName(chat))
  if ('reason' in back) return back
  if (back.value !== text) return FAILED
  const read = readChat(chat, text, {})
  if ('reason' in read) return read
  const { history } = read.value.entry.conversation
  const expected = joinedHistory(entry.conversation.history)
  return history.length === expected.length && eventsIn(history) === eventsIn(expected) ? read : FAILED
}

/** Vom engsten zum weitesten. */
const PROFILES = ['read-only', 'approval', 'workspace', 'full'] as const
/** Womit der nächste Auftrag liefe: die Wahl des Nutzers, sonst die des laufenden oder des letzten. */
function chosenIn({ ownerOptions, conversation: { snapshot } }: NativeEntry) {
  return ownerOptions ?? (snapshot.phase === 'active' ? snapshot.config : snapshot.lastRun?.config)
}

/** Die engere der beiden Wahlen; die Shell nur, wenn beide sie erlauben. `undefined`: Die eigene ist nicht weiter. */
function narrower(entry: NativeEntry, other: NativeEntry): NativeEntry['ownerOptions'] {
  const [own, there] = [chosenIn(entry), chosenIn(other)]
  if (!own || !there) return
  const isWider = PROFILES.indexOf(own.profile) > PROFILES.indexOf(there.profile)
  if (!isWider && (!own.shell || there.shell || own.profile !== there.profile)) return
  const { model, effort } = own
  const { profile } = isWider ? there : own
  return { model, effort, profile, ...(isWider && there.shell && { shell: there.shell }) }
}

/**
 * Gilt ein Recht nur auf einer Seite, gilt es nicht: Eine ältere App oder eine zurückgelegte Kopie weiß nicht, dass der
 * Nutzer es inzwischen zurücknahm. Dann fragt Minimap lieber noch einmal.
 */
function withAgreedRights(entry: NativeEntry, other: NativeEntry): NativeEntry {
  const ownerOptions = narrower(entry, other)
  const agreed = ownerOptions ? { ...entry, ownerOptions } : entry
  if (!agreed.allowsAll || (other.allowsAll && other.allowedBy === agreed.allowedBy)) return agreed
  const { allowsAll: _all, allowedBy: _device, ...rest } = agreed
  return rest
}

/**
 * Fehlt der Chat hier, ist mit ihm fort, was der Nutzer inzwischen zurücknahm. Dann bringt der alte Bestand kein Recht mit:
 * weder „Alles erlauben“ noch einen Zugriff ohne Freigaben; dafür gilt „Nur lesen“ bis zur nächsten Wahl (E133).
 */
function withoutRights({ allowsAll: _all, allowedBy: _device, ...entry }: NativeEntry): NativeEntry {
  const chosen = chosenIn(entry)
  if (!chosen || !isUnattended(chosen.profile)) return entry
  return { ...entry, ownerOptions: { model: chosen.model, effort: chosen.effort, profile: 'read-only' } }
}

/** Der erste Umzug. Scheitert ein Chat, gilt weiter der alte Bestand, und der nächste Anlauf beginnt von vorn. */
export function moveChats(
  files: ChatFiles,
  stamp: string,
  old: readonly OldChat[]
): NativeReply<{ chats: Chats; stand: Stand }> {
  const begun = writeStand(files, { old: stamp, seen: {}, gone: [], leaving: [], moving: true })
  if ('reason' in begun) return begun
  const chats: Chats = new Map()
  const seen: Stand['seen'] = {}
  for (const { entry, mark } of old) {
    const placed = placeChat(files, entry, 0)
    if ('reason' in placed) return placed
    chats.set(idOf(entry), placed.value)
    seen[idOf(entry)] = { there: mark, here: placed.value.last }
  }
  // Reste eines abgebrochenen Umzugs: Ihr Chat kann inzwischen gelöscht sein und käme sonst zurück.
  const names = files.names()
  if ('reason' in names) return names
  const present = new Set(names.value)
  const kept = new Set<string>()
  for (const [id, chat] of chats) {
    const name = chatName(id)
    kept.add(wholeName(name))
    if (teamFileIn(present, name)) chat.hasTeamFile = true
  }
  // Die Startbelege sind vom Journal getrennt. Auch ein neuer Anlauf muss sie noch lesen können.
  for (const name of names.value)
    if (
      isOwnName(name) &&
      !name.endsWith('.receipts.json') &&
      !name.endsWith('.team.json') &&
      !name.endsWith('.team.json.pending') &&
      !kept.has(name) &&
      'reason' in files.remove(name)
    )
      return FAILED
  const stand = { old: stamp, seen, gone: [], leaving: [] }
  const written = writeStand(files, stand)
  return 'reason' in written ? written : { value: { chats, stand } }
}

/**
 * Eine ältere App hat nach dem Umzug weitergearbeitet. Was nur dort weiterging oder neu entstand, gilt auch hier; der
 * Stand, den es ersetzt, bleibt als Abschrift, wenn darin etwas anderes steht. Ging ein Chat auf beiden Seiten weiter,
 * oder fehlt dort etwas, das hier steht, bleibt der von hier; der andere liegt daneben, und Minimap sagt es. Fehlt ein
 * Chat nur dort, bleibt er: Ob ihn jemand löschte oder die Datei gekürzt ist, lässt sich nicht unterscheiden.
 */
export function takeOver(
  files: ChatFiles,
  { chats, stand, damaged }: { chats: Chats; stand: Stand; damaged: ReadonlySet<string> },
  stamp: string,
  old: readonly OldChat[]
): NativeReply<{ stand: Stand; notices: StoredChatNotice[] }> {
  const { lost: _lost, waits: _waits, says = [], ...before } = stand
  const next = { ...before, old: stamp, seen: { ...stand.seen }, leaving: [...stand.leaving] }
  const notices: StoredChatNotice[] = [...says]

  /** Eine Abschrift neben dem Chat. Der Name hängt am Inhalt: Nach einem Abbruch entsteht keine zweite. */
  function copied(entry: NativeEntry, kind: 'weitere' | 'ersetzt'): NativeReply<true> {
    const text = [...wholeParts(entry, 0)()].join('')
    const mark = createHash('sha256').update(text).digest('hex').slice(0, 12)
    return files.write(`${chatName(idOf(entry))}.${mark}.${kind}.json`, text)
  }
  function say({ title: name, ...entry }: NativeEntry, reason: StoredChatNotice['reason']): void {
    const { environment } = entry
    const id = idOf(entry)
    const known = notices.findIndex((notice) => notice.id === id)
    if (known >= 0) notices.splice(known, 1)
    notices.push({ id, environment, ...(name === undefined ? {} : { name }), reason })
  }
  /** Steht der Chat erst ersetzt da, sieht ihm niemand mehr an, was zu sagen war: Darum kommt es vorher in den Stand. */
  function placed(entry: NativeEntry, through: number, isNew: boolean): NativeReply<ReadChat> {
    const noted = isNew ? writeStand(files, { ...stand, says: notices }) : { value: true }
    return 'reason' in noted ? noted : placeChat(files, entry, through)
  }
  function setAside({ entry }: OldChat): NativeReply<true> {
    say(entry, 'two-versions')
    return copied(entry, 'weitere')
  }
  /** Der Stand von hier weicht dem von dort, der andere Angaben hat. */
  function outdated(mine: NativeEntry, there: NativeEntry): NativeReply<true> {
    // Dort kam nichts dazu, und doch steht es anders da: vielleicht eine zurückgelegte Kopie. Das sieht der Nutzer.
    if (continues(mine, there)) say(mine, 'older-state')
    return copied(mine, 'ersetzt')
  }
  /**
   * Welcher Stand gilt. Wer unterliegt und etwas Eigenes hat, liegt dann schon daneben; sonst scheitert der Abgleich.
   */
  function winner(chat: OldChat, mine: ReadChat): NativeReply<'here' | 'there'> {
    const before = stand.seen[idOf(chat.entry)]
    // Ohne Stand von dort entstand er hier; ein Abgleich war das nicht.
    const known = before?.there ? before : undefined
    if (known?.there === chat.mark || isSameChat(mine.entry, chat.entry)) return { value: 'here' }
    const isSameBeside = hasSameDetails(mine.entry, chat.entry)
    if (known?.here === mine.last && continues(chat.entry, mine.entry)) {
      const kept = isSameBeside ? { value: true } : outdated(mine.entry, chat.entry)
      return 'reason' in kept ? kept : { value: 'there' }
    }
    // Hier steht alles von dort und mehr. Ohne früheren Abgleich ist nicht bekannt, wer wem folgt: Dann liegen die
    // übrigen Angaben daneben. Zu sagen ist es nur, wenn dort ein eigener Entwurf steht.
    const isAhead = continues(mine.entry, chat.entry)
    if (isAhead && isSameBeside) return { value: 'here' }
    const { draft } = chat.entry
    const isQuiet = isAhead && !known && (!draft || JSON.stringify(draft) === JSON.stringify(mine.entry.draft))
    const kept = isQuiet ? copied(chat.entry, 'weitere') : setAside(chat)
    return 'reason' in kept ? kept : { value: 'here' }
  }

  /** Ersetzt den Chat von hier. Die Nummern seiner Enden stehen schon im neuen; bleibt eine Datei liegen, zählt sie nicht. */
  function replaced(mine: ReadChat, entry: NativeEntry, isNew: boolean): NativeReply<ReadChat> {
    const written = placed(entry, mine.last + 1, isNew)
    if ('value' in written) {
      if (mine.hasTeamFile) written.value.hasTeamFile = true
      for (const slot of SLOTS) if (mine.ends[slot]) files.remove(endName(chatName(idOf(entry)), slot))
    }
    return written
  }
  /** Der Chat, der danach hier gilt. */
  function settled(chat: OldChat, id: string): NativeReply<ReadChat> {
    const mine = chats.get(id)
    if (!mine) {
      // Seine Datei hier fehlt: Was nach dem Umzug dazukam, ist mit ihr fort.
      if (stand.seen[id]) say(chat.entry, 'incomplete')
      return placed(withoutRights(chat.entry), 0, !!stand.seen[id])
    }
    const told = notices.at(-1)
    const won = winner(chat, mine)
    if ('reason' in won) return won
    if (won.value === 'there') return replaced(mine, withAgreedRights(chat.entry, mine.entry), notices.at(-1) !== told)
    if (stand.seen[id]?.there === chat.mark) return { value: mine }
    const entry = withAgreedRights(mine.entry, chat.entry)
    return entry === mine.entry ? { value: mine } : replaced(mine, entry, notices.at(-1) !== told)
  }

  // Hier gelöscht, dort wieder hineingeschrieben: Es verschwindet noch einmal.
  const ids = new Set(old.map(({ entry }) => idOf(entry)))
  next.leaving = [...new Set([...stand.leaving, ...stand.gone.filter((id) => ids.has(id))])]
  const waits: string[] = []
  for (const chat of old) {
    const id = idOf(chat.entry)
    if (stand.gone.includes(id)) continue
    // Nicht lesbar heißt auch: Die Datei hier wird nie überschrieben. Was dort dazukam, folgt, sobald sie wieder zählt.
    if (damaged.has(chatName(id))) {
      if (stand.seen[id]?.there !== chat.mark) waits.push(id)
      continue
    }
    const here = settled(chat, id)
    if ('reason' in here) return here
    chats.set(id, here.value)
    next.seen[id] = { there: chat.mark, here: here.value.last }
  }
  const settledStand = { ...next, ...(waits.length ? { waits } : {}) }
  const written = writeStand(files, settledStand)
  return 'reason' in written ? written : { value: { stand: settledStand, notices } }
}
