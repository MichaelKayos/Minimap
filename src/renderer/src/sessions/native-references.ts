import type { NativeDraft } from '../../../shared/contract/native'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { maxContextBytes } from '../../../shared/sessions/native-context'

type Reference = NativeDraft['references'][number]
export type Tab = 'files' | 'skills'
export interface Query {
  tab: Tab
  filter: string
  from: number
  to: number
}
export function queryAt(text: string, caret: number): Query | undefined {
  const before = text.slice(0, caret)
  const match = /(?:^|\s)@([^\s@]*)$/.exec(before)
  if (match) return { tab: 'files', filter: match[1] ?? '', from: before.lastIndexOf('@'), to: caret }
  if (/^\/\S*$/.test(before)) return { tab: 'skills', filter: before.slice(1), from: 0, to: caret }
}
export function addReference(items: Reference[], entry: Reference) {
  const key = JSON.stringify(entry)
  if (items.some((item) => JSON.stringify(item) === key)) return true
  if (items.length >= 49) return false
  items.push(entry)
  return true
}
export function contextFailure(reason: NativeReason) {
  if (reason === 'invalid-input') return 'stale'
  if (reason === 'permission-required') return 'outside'
  if (reason === 'missing') return 'missing'
  if (reason === 'unsupported') return 'unsupported'
  if (reason === 'invalid') return 'invalid'
}

export async function readAttachments(files: File[]) {
  const value: { name: string; text: string }[] = []
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  try {
    for (const file of files) {
      size += file.size
      if (size > maxContextBytes) return { reason: 'invalid' } as const
      const text = decoder.decode(await file.arrayBuffer())
      if (text.includes('\0')) return { reason: 'invalid' } as const
      value.push({ name: file.name, text })
    }
    return { value }
  } catch {
    return { reason: 'invalid' } as const
  }
}
