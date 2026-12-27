import type { NativeDraft } from '../../../shared/contract/native'
import type { Messages } from '../../../shared/i18n'
import { referenceLabel } from './native-options'
import type { NativeReason } from '../../../shared/sessions/native-values'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { maxContextBytes, imageFile, officeFile } from '../../../shared/sessions/native-context'

type Reference = NativeDraft['references'][number]
// Eine Stelle der Nachricht bleibt für das Antwortzitat frei.
const maxDraftReferences = 49
export type Tab = 'files' | 'skills'
export interface Query {
  tab: Tab
  filter: string
  from: number
  to: number
}
export function insertSkillAt(
  draft: { text: string; references: Reference[] },
  id: string,
  from: number,
  to: number,
  version?: string
) {
  const before = draft.text.slice(0, from)
  const after = draft.text.slice(to)
  const token = (/\S$/.test(before) ? ' ' : '') + '/' + id + (/^\s/.test(after) ? '' : ' ')
  if (before.length + token.length + after.length > 100000) return
  const ref = { kind: 'skill' as const, id, ...(version ? { version } : {}) }
  const index = draft.references.findIndex((item) => item.kind === 'skill' && item.id === id)
  if (index >= 0) draft.references[index] = ref
  else if (!addReference(draft.references, ref)) return
  draft.text = before + token + after
  return before.length + token.length
}
export function queryAt(text: string, caret: number): Query | undefined {
  const before = text.slice(0, caret)
  const match = /(?:^|\s)@([^\s@]*)$/.exec(before)
  if (match) return { tab: 'files', filter: match[1] ?? '', from: before.lastIndexOf('@'), to: caret }
  const skill = /(?:^|\s)\/([a-zA-Z0-9._-]*)$/.exec(before)
  if (skill) return { tab: 'skills', filter: skill[1] ?? '', from: before.lastIndexOf('/'), to: caret }
}
export function keepSelectedSkills(items: Reference[], text: string) {
  const tokens = new Set(text.split(/\s+/))
  return items.filter((item) => item.kind !== 'skill' || tokens.has('/' + item.id))
}
// Aus dem gespeicherten Verlauf können dieselben Felder in anderer Reihenfolge kommen.
export function referenceKey(entry: Reference) {
  return JSON.stringify(entry, Object.keys(entry).sort())
}
function referenceIndex(items: Reference[], entry: Reference) {
  const key = referenceKey(entry)
  return items.findIndex((item) => referenceKey(item) === key)
}
export function addReference(items: Reference[], entry: Reference) {
  if (referenceIndex(items, entry) >= 0) return true
  if (items.length >= maxDraftReferences) return false
  items.push(entry)
  return true
}
interface DraftParts {
  references: Reference[]
  attachments: { name: string }[]
  collisions: { name: string }[]
}
/** Entfernt nur aus dem ungesendeten Entwurf, eine Anlage samt ihrer Datei. */
export function removeReference(draft: DraftParts, index: number) {
  const [item] = draft.references.splice(index, 1)
  if (item?.kind !== 'attachment') return
  draft.attachments = draft.attachments.filter((entry) => entry.name !== item.name)
  draft.collisions = draft.collisions.filter((entry) => entry.name !== item.name)
}
export function referenceName(ref: Reference, messages: Messages) {
  const name = referenceLabel(ref)
  if (ref.kind === 'skill' || ref.kind === 'attachment') return messages.nativeReferences[ref.kind] + ' · ' + name
  if (ref.kind === 'review-line') return messages.nativeChat.review[ref.side] + ' · ' + name
  if (ref.kind === 'quote') return messages.nativeChat.quoted + ' · ' + name
  if (ref.kind === 'glance') return messages.nativeReferences.glance
  return name
}
/**
 * Ob der Composer den Blick anhängen kann (agenten-zugriff/11): nur mit bestätigten Anhängen des Anbieters und einem
 * Modell mit Bildern; sonst der Grund. Ohne Fähigkeiten oder Modell `undefined`: noch nichts zu sagen.
 */
export function glanceAvailability(capabilities: NativeCapabilities | undefined, model: string | undefined) {
  if (!capabilities || model === undefined) return undefined
  if (capabilities.features.attachments !== 'confirmed') return 'no-attachments' as const
  return capabilities.models.find((item) => item.id === model)?.images === true
    ? ('ready' as const)
    : ('no-images' as const)
}
export function contextFailure(reason: NativeReason) {
  if (reason === 'invalid-input') return 'stale'
  if (reason === 'permission-required') return 'outside'
  if (reason === 'missing') return 'missing'
  if (reason === 'unsupported') return 'unsupported'
  if (reason === 'invalid') return 'invalid'
}

async function fileContent(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (officeFile.test(file.name)) {
    const { officeText } = await import('./native-office')
    return officeText(bytes, file.name)?.trim() || undefined
  }
  if (!imageFile.test(file.name)) return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  const ext = file.name.split('.').at(-1)?.toLowerCase()
  let encoded = ''
  for (let i = 0; i < bytes.length; i += 24576) encoded += btoa(String.fromCharCode(...bytes.subarray(i, i + 24576)))
  return 'data:image/' + (ext === 'jpg' ? 'jpeg' : ext) + ';base64,' + encoded
}

export async function readAttachments(files: File[]) {
  const value: { name: string; text: string }[] = []
  let size = 0
  try {
    for (const file of files) {
      if (file.size > maxContextBytes || (!officeFile.test(file.name) && size + file.size > maxContextBytes))
        return { reason: 'invalid' } as const
      const text = await fileContent(file)
      if (text === undefined || text.includes('\0')) return { reason: 'invalid' } as const
      if (imageFile.test(file.name)) size += file.size
      else size += new TextEncoder().encode(text).length
      if (size > maxContextBytes) return { reason: 'invalid' } as const
      value.push({ name: file.name, text })
    }
    return { value }
  } catch {
    return { reason: 'invalid' } as const
  }
}
