/** Lädt alle Chats aus ihren Dateien (remote-control/375). Eine kaputte betrifft nur ihren Chat und bleibt, wie sie ist. */
import { teamFileIn } from './chat-team-failures'
import { createHash } from 'node:crypto'
import type { ChatFiles } from '../../ports/chat-files'
import type { Logger } from '../../ports/logger'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { NativeEntry, StoredChatNotice } from '../../ports/native-history'
import type { Chats } from './chat-move'
import { chatName, endName, headIn, idOf, readChat, SLOTS, wholeName, type ReadChat, type Slot } from './chat-text'

/** Eine Abschrift dessen, was nicht zählt. Derselbe Inhalt ergibt denselben Namen, auch beim nächsten Start. */
export function layAside(files: ChatFiles, chat: string, text: string): NativeReply<true> {
  const name = `${chat}.${createHash('sha256').update(text).digest('hex').slice(0, 12)}.defekt`
  return files.write(name, text)
}

/** Der Chat zu einer ganzen Datei oder einem Ende: Fehlt die ganze, ist er beschädigt und nicht einfach fort. */
const chatOf = (name: string): string | undefined => /^([a-f0-9]{40})(?:\.json|\.[12]\.jsonl)$/.exec(name)?.[1]

interface Found {
  /** Die ganze Datei; fehlt sie oder ist sie nicht zu lesen, `undefined`. */
  text: string | undefined
  ends: Partial<Record<Slot, string>>
  /** Ein Ende ist da, lässt sich aber gerade nicht lesen. Das ist keines, das fehlt. */
  isUnread: boolean
}
function filesOf(files: ChatFiles, present: ReadonlySet<string>, chat: string): Found {
  const textOf = (name: string): string | undefined => {
    const read = present.has(name) ? files.read(name) : undefined
    return read && 'value' in read ? read.value : undefined
  }
  const found: Found = { text: textOf(wholeName(chat)), ends: {}, isUnread: false }
  for (const slot of SLOTS) {
    const end = textOf(endName(chat, slot))
    if (end !== undefined) found.ends[slot] = end
    else if (present.has(endName(chat, slot))) found.isUnread = true
  }
  return found
}
const readFound = (chat: string, { text, ends, isUnread }: Found): NativeReply<ReadChat> =>
  text === undefined || isUnread ? { reason: 'storage' } : readChat(chat, text, ends)

/** Was sich von einem nicht lesbaren Chat noch sagen lässt. */
const damageOf = ({ text, ends }: Found, reason: string): StoredChatNotice => ({
  ...headIn(text ?? Object.values(ends)[0] ?? ''),
  reason: reason === 'unsupported-version' ? reason : 'corrupt'
})
function cutOf(entry: NativeEntry): StoredChatNotice {
  const { title, environment } = entry
  return { id: idOf(entry), environment, ...(title === undefined ? {} : { name: title }), reason: 'incomplete' }
}

interface Reading {
  chats: Chats
  /** Je Name der Dateien, was an ihrem Chat nicht zu lesen ist. */
  damaged: Map<string, StoredChatNotice>
  /** Chats, denen am Ende etwas fehlt. */
  cut: StoredChatNotice[]
}
export function readChats(
  files: ChatFiles,
  removed: readonly string[],
  log?: Pick<Logger, 'error'>
): NativeReply<Reading> {
  const names = files.names()
  if ('reason' in names) return names
  const present = new Set(names.value)
  const gone = new Set(removed.map(chatName))
  const reading: Reading = { chats: new Map(), damaged: new Map(), cut: [] }
  for (const chat of new Set(names.value.map(chatOf))) {
    if (!chat || gone.has(chat)) continue
    const found = filesOf(files, present, chat)
    const read = readFound(chat, found)
    if ('reason' in read) {
      reading.damaged.set(chat, damageOf(found, read.reason))
      log?.error('native-chats.damaged', chat)
      continue
    }
    const { entry, isCut } = read.value
    if (isCut) {
      const kept = Object.values(found.ends).map((end) => layAside(files, chat, end))
      // Ohne Abschrift überschriebe die nächste Sicherung die einzige Fassung: Dann bleibt der Chat, wie er ist.
      if (kept.some((one) => 'reason' in one)) {
        reading.damaged.set(chat, damageOf(found, 'storage'))
        log?.error('native-chats.lay-aside', chat)
        continue
      }
      reading.cut.push(cutOf(entry))
      log?.error('native-chats.incomplete', chat)
    }
    if (teamFileIn(present, chat)) read.value.hasTeamFile = true
    reading.chats.set(idOf(entry), read.value)
  }
  return { value: reading }
}
