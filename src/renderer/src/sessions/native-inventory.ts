import { isClaudeInstance } from '../../../shared/accounts/instance'
import type { Messages } from '../../../shared/i18n'
import type { InventoryRecord, InventoryProvider } from '../../../shared/sessions/native-inventory'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { Draft } from './native-queue'
import { permittedNativeProfiles } from '../../../shared/sessions/native-provider'

type Words = Messages['nativeInventory']
type State = keyof Words['states']
type Item = { name: string; source: string; state: State }
type Feature = NativeCapabilities['features']['skills']
function feature(status: Feature): State {
  if (status === 'confirmed') return 'available'
  return status === 'unsupported' ? 'unsupported' : 'unknown'
}
function access(status: Feature, enabled: boolean): State {
  if (status !== 'confirmed') return feature(status)
  return enabled ? 'approval' : 'off'
}
export function tools(
  data: NativeCapabilities | undefined,
  draft: Draft,
  snapshot: NativeSnapshot,
  words: Words
): Item[] {
  const options = snapshot.phase === 'active' ? snapshot.config : draft.options
  const features = data?.features
  const editing = options?.profile === 'approval' && !!data && permittedNativeProfiles(data).includes('approval')
  const shell = editing && !!options?.shell
  const model = data?.models.find((model) => model.id === options?.model)
  const states: Record<keyof Words['labels'], State> = {
    read: feature(features?.references),
    edit: access(features?.['file-approval'], editing),
    shell: access(features?.['command-approval'], shell),
    attachments: feature(features?.attachments),
    images: !model ? 'unknown' : model.images ? feature(features?.attachments) : 'model'
  }
  const source = words.adapter
  const provider = isClaudeInstance(snapshot.providerId) ? words.claude : words.codex
  const { labels } = words
  return [
    { name: labels.read, source: provider.read, state: states.read },
    { name: labels.edit, source: provider.edit, state: states.edit },
    { name: labels.shell, source: provider.shell, state: states.shell },
    { name: labels.attachments, source, state: states.attachments },
    { name: labels.images, source, state: states.images }
  ]
}

function location(provider: InventoryProvider, item: InventoryRecord) {
  if (item.entry) return item.entry
  if (item.source === 'agents') return '.agents/skills'
  if (item.source === 'project' && item.location === 'skills' && provider === 'codex') return '.agents/skills'
  if (item.source === 'project' && item.location !== '.mcp.json') return '.' + provider + '/' + item.location
  return item.location
}

export function sourceLabel(provider: InventoryProvider, item: InventoryRecord, words: Words) {
  return words.locations[item.source] + ' · ' + location(provider, item)
}

export function sectionHint(provider: InventoryProvider, section: InventoryRecord['category'], words: Words) {
  if (section === 'memory' && isClaudeInstance(provider)) return words.notes.claudeMemory
  if (section === 'skills' && isClaudeInstance(provider)) return words.notes.claudeSkills
  return words.notes[section]
}
