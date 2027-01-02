/**
 * Schreibt einen Chat (remote-control/375). Jede Sicherung hängt eine Zeile an sein Ende; liegt sie auf der Platte, heißt
 * er gespeichert. Der ganze Chat ist nur eine Zusammenfassung davon. Er entsteht daneben, in Teilen, und nur, wenn hier
 * kein Lauf arbeitet (`chat-renewal.ts`).
 *
 * Beginnt er, kommt Neues an den anderen Platz. Der alte wird erst frei, wenn der ganze Chat samt Umbenennen sicher
 * liegt. Gelingt das nicht, wächst das aktuelle Ende weiter: Es wird nie gekürzt, und ein drittes gibt es nicht.
 */
import type { ChatFiles } from '../../ports/chat-files'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { NativeEntry } from '../../ports/native-history'
import { teamWriter } from './chat-team-failures'
import { changeOf, headOfEnd, knownOf, type Known } from './chat-line'
import { chatName, endName, SLOTS, wholeName, wholeParts, type ReadChat, type Slot } from './chat-text'

/** Ab hier lohnt sich eine neue ganze Datei: so viele Zeichen im Ende, bei großen Chats ein Viertel von ihnen. */
export const LONG_END = 256 * 1024
const SHARE = 4

type Files = Pick<ChatFiles, 'read' | 'write' | 'append' | 'writeLater' | 'remove'>
export type ChatWriter = ReturnType<typeof chatWriter>

export function chatWriter(files: Files, longEnd: number, id: string, start?: ReadChat) {
  const chat = chatName(id)
  let known: Known | undefined = start && knownOf(start.entry)
  let { last = 0, size = 0, ends = {}, slot = 1 as Slot, isCut = false } = start ?? {}
  let latest: NativeEntry | undefined
  let isGone = false

  /**
   * Der ganze Chat in einem Zug: beim ersten Mal, dann ist er klein, und nach einer Lücke. Die Enden mit der Lücke liegen
   * da schon als Abschrift daneben; ihre Nummern sind kleiner als die neue und zählen nicht mehr.
   */
  function writeWhole(entry: NativeEntry): NativeReply<true> {
    const text = [...wholeParts(entry, last + 1)()].join('')
    const saved = files.write(wholeName(chat), text)
    if ('reason' in saved) {
      // Ein neuer Chat, der nicht gesichert ist, entsteht nicht: Steht er doch da, käme er beim nächsten Start hervor.
      if (!known) files.remove(wholeName(chat))
      return saved
    }
    last += 1
    size = text.length
    known = knownOf(entry)
    for (const at of SLOTS) if (ends[at]) files.remove(endName(chat, at))
    ends = {}
    isCut = false
    return saved
  }

  /**
   * Bringt das Ende auf den Stand, der gilt, dazu `line`. Nach einem gescheiterten Schreiben ist es offen: Vielleicht steht
   * dort eine halbe Zeile, vielleicht eine ganze, die als abgelehnt galt. Nur hier wird es wieder heil, und jede Sicherung
   * kommt hier vorbei, auch eine ohne Neues. Vorher heißt nichts gespeichert, und kein Platz wechselt.
   */
  function put(line: string): NativeReply<true> {
    const name = endName(chat, slot)
    const end = ends[slot]
    if (end && !end.isTorn) {
      if (!line) return { value: true }
      const saved = files.append(name, line)
      if ('value' in saved) end.length += line.length
      else end.isTorn = true
      return saved
    }
    if (!end && !line) return { value: true }
    // Alles in einem Zug an derselben Stelle: das heile Stück, sonst ein neuer Anfang. Ein drittes Ende gibt es nicht.
    const sound = soundPart(name, end?.length ?? 0)
    if ('reason' in sound) return sound
    const saved = files.write(name, sound.value + line)
    const isTorn = 'reason' in saved
    ends[slot] = { length: isTorn ? (end?.length ?? 0) : sound.value.length + line.length, isTorn }
    return saved
  }
  /** So viel vom Ende ist bestätigt. Ohne ein bestätigtes Stück ersetzt der Kopf, was von früher auf dem Platz liegt. */
  function soundPart(name: string, length: number): NativeReply<string> {
    if (!length) return { value: headOfEnd(id) }
    const text = files.read(name)
    if ('reason' in text) return text
    if (text.value === undefined || text.value.length < length) return { reason: 'storage' }
    return { value: text.value.slice(0, length) }
  }

  function save(entry: NativeEntry): NativeReply<true> {
    latest = entry
    if (!known || isCut) return writeWhole(entry)
    const now = knownOf(entry)
    const line = changeOf(entry, now, known, last + 1)
    const saved = put(line ?? '')
    if ('reason' in saved || line === undefined) return saved
    last += 1
    known = now
    return saved
  }

  /** Alle Enden zusammen, in Zeichen. */
  const tail = (): number => SLOTS.reduce((sum, at) => sum + (ends[at]?.length ?? 0), 0)
  // Die Zwischenfassung konnte das fremde Feld auch in einer älteren Journalzeile enthalten.
  // Erst nach gesichertem Beleg den Chat vollständig ersetzen, damit main keine Zeile verliert.
  const migrate = start?.entry.failedTeam !== undefined
  const write = teamWriter(files, `${chat}.team.json`, id, save, start?.entry, start?.hasTeamFile)
  if (start && migrate) {
    isCut = true
    write(start.entry)
  }
  return {
    save: write,
    /** Das Ende ist lang, und hier arbeitet kein Lauf: Zeit für eine neue ganze Datei. */
    isDue: (): boolean =>
      !isGone && latest?.conversation.snapshot.phase !== 'active' && tail() > Math.max(longEnd, size / SHARE),
    /** `false`: Es gelang nicht. Verloren ist nichts, das Ende hat weiter alles. */
    async renew(): Promise<boolean> {
      // Was noch nicht gesichert ist, stünde sonst im ganzen Chat und danach noch einmal im Ende.
      if (!latest || 'reason' in save(latest)) return false
      const through = last
      const parts = wholeParts(latest, through)
      const other: Slot = slot === 1 ? 2 : 1
      const before = slot
      // Liegt dort noch das Ende eines gescheiterten Anlaufs, bleibt alles auf diesem Platz.
      const isSwitched = !ends[other]
      if (isSwitched) slot = other
      let length = 0
      async function* measured(): AsyncGenerator<string> {
        for (const part of parts()) {
          length += part.length
          yield part
          await new Promise((resolve) => setImmediate(resolve))
        }
      }
      const saved = await files.writeLater(wholeName(chat), measured(), () => !isGone)
      if ('reason' in saved || !saved.value) return isGone
      size = length
      // Bleibt die Datei liegen, zählt sie beim Laden nicht: Ihre Nummern stehen schon im ganzen Chat.
      const free = isSwitched ? before : other
      files.remove(endName(chat, free))
      delete ends[free]
      return true
    },
    /** Der Chat ist gelöscht: Was gerade noch geschrieben wird, ersetzt nichts mehr. */
    forget(): void {
      isGone = true
    }
  }
}
