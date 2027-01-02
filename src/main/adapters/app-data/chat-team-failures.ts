/** Abgelehnte Teamstarts gelten auch nach dem Neustart. Das strenge Chatformat von main kennt sie nicht. */
import * as v from 'valibot'
import { teamMemberSchema } from '../../../shared/sessions/native-team'
import type { ChatFiles } from '../../ports/chat-files'
import type { NativeReply } from '../../ports/native-agent-provider'
import type { NativeEntry } from '../../ports/native-history'

const stored = v.strictObject({ format: v.literal(1), id: v.string(), rows: v.array(teamMemberSchema) })
type Files = Pick<ChatFiles, 'read' | 'write'>
type Save = (entry: NativeEntry) => NativeReply<true>
const storage = { reason: 'storage' } as const
type Rows = NonNullable<NativeEntry['failedTeam']>

export function teamFileIn(names: ReadonlySet<string>, chat: string) {
  return names.has(chat + '.team.json') || names.has(chat + '.team.json.pending')
}

function decode(text: string, id: string) {
  try {
    const parsed = v.safeParse(stored, JSON.parse(text))
    if (parsed.success && parsed.output.id === id) return parsed.output.rows
  } catch {
    // Eine beschädigte Nebendatei darf weder überschrieben werden noch den Chat selbst sperren.
  }
}

// Beim Wechsel über eine Zwischenfassung können beide Dateien neue Belege enthalten.
function combined(known: Rows, inline: NativeEntry['failedTeam']) {
  if (!inline) return known
  const byId = new Map(known.map((row) => [row.id, row]))
  for (const row of inline) {
    const previous = byId.get(row.id)
    if (previous && (previous.sessionId !== row.sessionId || previous.failure !== row.failure)) return
    byId.set(row.id, row)
  }
  return [...byId.values()]
}

// Widersprüche nie durch die Wahl einer Fassung entscheiden. Die zweite bleibt getrennt erhalten.
function preserve(files: Files, name: string, id: string, rows: Rows): NativeReply<true> {
  const found = files.read(name)
  if ('reason' in found) return found
  const previous = found.value === undefined ? [] : decode(found.value, id)
  if (!previous) return storage
  const kept = new Map([...previous, ...rows].map((row) => [JSON.stringify(row), row]))
  return files.write(name, JSON.stringify({ format: 1, id, rows: [...kept.values()] }))
}

export function teamWriter(
  files: Files,
  name: string,
  id: string,
  journal: Save,
  entry?: NativeEntry,
  present = false
): Save {
  let known: NativeEntry['failedTeam']
  function save(current: NativeEntry): NativeReply<true> {
    if (!current.failedTeam && !current.teamUnreadable) return journal(current)
    const { failedTeam, teamUnreadable, ...plain } = current
    if (failedTeam && failedTeam !== known) {
      const result = teamUnreadable
        ? preserve(files, name + '.pending', id, failedTeam)
        : files.write(name, JSON.stringify({ format: 1, id, rows: failedTeam }))
      if ('reason' in result) return result
      known = failedTeam
    }
    return journal(plain)
  }
  if (entry && present) {
    const found = files.read(name)
    if ('value' in found && found.value !== undefined) known = decode(found.value, id)
    const pending = files.read(name + '.pending')
    const merged = known && 'value' in pending && pending.value === undefined && combined(known, entry.failedTeam)
    if (!merged) entry.teamUnreadable = true
    else entry.failedTeam = merged
  }
  return save
}
