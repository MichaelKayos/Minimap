import * as v from 'valibot'
import { automation } from '../../shared/sessions/native-automation'
import { cwd, identifier, providerId, accountId } from '../../shared/sessions/native-values'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { NativeReply } from '../ports/native-agent-provider'

const stored = v.strictObject({
  confirmed: v.literal(true),
  root: cwd,
  cwd,
  folder: identifier,
  providerId,
  accountId,
  job: automation
})
export type StoredAutomation = v.InferOutput<typeof stored>
const jobs = v.pipe(
  v.array(stored),
  v.maxLength(100),
  v.check((rows) => new Set(rows.map((row) => row.job.id)).size === rows.length)
)
const file = v.strictObject({ format: v.literal(1), jobs })
type Data = Pick<AppData, 'readChecked' | 'update'>
const failed = { reason: 'storage' } as const
const invalid = { reason: 'corrupt' } as const
function parse(raw: unknown): NativeReply<StoredAutomation[]> {
  if (raw === undefined) return { value: [] }
  const result = v.safeParse(file, raw)
  return result.success ? { value: result.output.jobs } : invalid
}

// Die Revision dient zugleich als Reservierung. Ein zweites Fenster oder ein
// alter Zeitgeber darf eine Entscheidung nicht ein zweites Mal ausführen.
export function automationStore(data: Data) {
  function read(): NativeReply<StoredAutomation[]> {
    try {
      const result = data.readChecked(APP_FILES.nativeAutomations)
      return result.ok ? parse(result.value) : failed
    } catch {
      return failed
    }
  }
  function write(row: StoredAutomation, expected: number, remove = false): NativeReply<true> {
    let result: NativeReply<true> = failed
    try {
      data.update(APP_FILES.nativeAutomations, (raw) => {
        const entries = parse(raw)
        if ('reason' in entries) {
          result = entries
          return
        }
        const previous = entries.value.find((item) => item.job.id === row.job.id)
        if ((previous?.job.revision ?? 0) !== expected) {
          result = { reason: 'busy' }
          return
        }
        const next = entries.value.filter((item) => item !== previous)
        if (!remove) next.push(row)
        const checked = v.safeParse(file, { format: 1, jobs: next })
        if (!checked.success) {
          result = invalid
          return
        }
        result = { value: true }
        return checked.output
      })
    } catch {
      return failed
    }
    return result
  }
  return { read, write }
}
