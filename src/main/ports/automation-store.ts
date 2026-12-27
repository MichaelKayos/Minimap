import * as v from 'valibot'
import { automation } from '../../shared/sessions/native-automation'
import { cwd, identifier, providerId, accountId } from '../../shared/sessions/native-values'
import type { NativeReply } from './native-agent-provider'

export const stored = v.strictObject({
  confirmed: v.literal(true),
  root: cwd,
  cwd,
  folder: identifier,
  providerId,
  accountId,
  job: automation
})
export type StoredAutomation = v.InferOutput<typeof stored>

export interface AutomationStore {
  read(): NativeReply<StoredAutomation[]>
  write(row: StoredAutomation, expected: number, remove?: boolean): NativeReply<true>
}
