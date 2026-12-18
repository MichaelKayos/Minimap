import type { NativeCapabilities, NativeStart } from '../../../shared/sessions/native-provider'
import { efforts } from '../../../shared/new-session'
import { imageFile, maxContextBytes } from '../../../shared/sessions/native-context'
import { interactionsStartArguments } from '../../../shared/interactions/mcp'
import { isolated } from './access'
import type { ClaudeModes } from './protocol'

const models = ['default', 'sonnet', 'opus', 'haiku']
const readTools = 'Read,Glob,Grep,AskUserQuestion'

const none: ClaudeModes = { workspace: false, bypass: false }

export function capabilities(
  projectSkills: boolean,
  version: string,
  approval: boolean,
  modes: ClaudeModes = none
): NativeCapabilities {
  const workspace = approval && modes.workspace
  const bypass = approval && modes.bypass
  const profiles: NativeCapabilities['profiles'] = approval ? ['read-only', 'approval'] : ['read-only']
  if (workspace) profiles.push('workspace')
  if (bypass) profiles.push('bypass')
  return {
    version,
    models: models.map((id) => ({ id, efforts: [...efforts], defaultEffort: null, images: true })),
    profiles,
    features: {
      stream: 'confirmed',
      history: 'confirmed',
      resume: 'confirmed',
      interrupt: 'confirmed',
      references: 'confirmed',
      attachments: 'confirmed',
      skills: approval && projectSkills ? 'confirmed' : 'unsupported',
      'workspace-write': workspace ? 'confirmed' : 'unsupported',
      bypass: bypass ? 'confirmed' : 'unsupported',
      sandbox: 'confirmed',
      'file-approval': approval ? 'confirmed' : 'unconfirmed',
      'command-approval': approval ? 'confirmed' : 'unconfirmed'
    }
  }
}

/** Der Modus, den die CLI im init melden muss. */
function permissionMode(profile: NativeStart['config']['profile']) {
  if (profile === 'workspace') return 'acceptEdits'
  if (profile === 'bypass') return 'bypassPermissions'
  return 'default'
}

/** Werkzeuge mit Einzelfreigabe (`ask`) und ohne (`allow`); der Rest bleibt gesperrt. */
function writeTools({ profile, shell }: NativeStart['config']): { ask: string[]; allow: string[] } {
  if (profile === 'bypass') return { ask: [], allow: ['Edit', 'Write', 'Bash'] }
  if (profile === 'workspace') return { ask: [], allow: ['Edit', 'Write'] }
  if (profile === 'approval') return { ask: shell ? ['Edit', 'Write', 'Bash'] : ['Edit', 'Write'], allow: [] }
  return { ask: [], allow: [] }
}

/**
 * Ohne `interactions` bleibt jede MCP-Konfiguration zu (leere Liste). Mit ihr bekommt der Lauf genau
 * den Server `minimap-interactions` aus der Datei und genau seine acht Werkzeuge (`--allowedTools`);
 * `--strict-mcp-config` hält die Server des Nutzers fern.
 */
function mcpArgs(interactions: { configPath: string } | undefined) {
  if (interactions) return ['--strict-mcp-config', ...interactionsStartArguments(interactions.configPath)]
  return ['--strict-mcp-config', '--mcp-config', JSON.stringify({ mcpServers: {} })]
}

/** `sealed`: die werkzeuglose Review (`sealed-review.ts`), nie mit `minimap-interactions`. */
export function printArgs(
  { sessionId, config }: NativeStart,
  resume: boolean,
  sealed = false,
  interactions?: { configPath: string }
) {
  const { ask, allow } = sealed ? { ask: [], allow: [] } : writeTools(config)
  const deny = ['Bash', 'Edit', 'Write'].filter((name) => !ask.includes(name) && !allow.includes(name))
  const mode = sealed ? 'default' : permissionMode(config.profile)
  return [
    ...isolated,
    // 2.1.347 lehnt bypassPermissions mit --restricted ab. Die Einstellungen halten --safe-mode und
    // --setting-sources fern, die Werkzeuge --tools und die Prüfung beim init.
    ...(mode === 'bypassPermissions' ? [] : ['--restricted']),
    '-p',
    '--verbose',
    '--input-format',
    'stream-json',
    '--output-format',
    'stream-json',
    '--include-partial-messages',
    '--tools',
    sealed ? '' : [readTools, ...ask, ...allow].join(','),
    ...(sealed ? ['--no-session-persistence'] : []),
    ...(deny.length ? ['--disallowedTools', deny.join(',')] : []),
    '--disable-slash-commands',
    '--permission-prompt-tool',
    'stdio',
    '--permission-mode',
    mode,
    ...(mode === 'bypassPermissions' ? ['--allow-dangerously-skip-permissions'] : []),
    ...mcpArgs(sealed ? undefined : interactions),
    '--no-chrome',
    '--settings',
    JSON.stringify({
      disableAllHooks: true,
      autoMemoryEnabled: false,
      env: { CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR: '1', CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1' },
      permissions: {
        blockReadsOutsideWorkingDirectories: true,
        blockWritesOutsideWorkingDirectories: true,
        ask,
        ...(allow.length ? { allow } : {}),
        deny
      }
    }),
    ...(config.model === 'default' ? [] : ['--model', config.model]),
    ...(config.effort ? ['--effort', config.effort] : []),
    resume ? '--resume' : '--session-id',
    sessionId
  ]
}

function imageSource(name: string, text: string) {
  const ext = name.split('.').at(-1)?.toLowerCase()
  const mime = 'image/' + (ext === 'jpg' ? 'jpeg' : ext)
  const prefix = 'data:' + mime + ';base64,'
  if (!text.startsWith(prefix)) return
  const data = text.slice(prefix.length)
  if (data.length > 4 * Math.ceil(maxContextBytes / 3)) return
  const bytes = Buffer.from(data, 'base64')
  if (bytes.toString('base64') !== data || !matchesImage(mime, bytes)) return
  return { size: bytes.length, source: { type: 'base64', media_type: mime, data } }
}

function matchesImage(mime: string, bytes: Buffer) {
  if (mime === 'image/png') return bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
  if (mime === 'image/jpeg') return bytes.subarray(0, 3).toString('hex') === 'ffd8ff'
  return (
    mime === 'image/webp' && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP'
  )
}

const profiles: readonly NativeStart['config']['profile'][] = ['read-only', 'approval', 'workspace', 'bypass']

function validOptions({ model, effort, profile, shell }: NativeStart['config']) {
  if (!profiles.includes(profile)) return false
  if (shell && profile !== 'approval') return false
  return models.includes(model) && (effort === null || efforts.some((option) => option === effort))
}

function contextBlock(
  ref: NativeStart['references'][number],
  payload: string | undefined,
  skills: ReadonlyMap<string, string>
) {
  if (ref.kind === 'skill') {
    const instructions = skills.get(ref.id)
    if (!instructions || payload !== undefined) return
    return { text: JSON.stringify({ ...ref, instructions }), bytes: Buffer.byteLength(instructions) }
  }
  if (ref.kind === 'attachment' && imageFile.test(ref.name)) {
    const image = payload && imageSource(ref.name, payload)
    if (!image) return
    return { text: JSON.stringify(ref), bytes: 0, image }
  }
  const text = 'text' in ref ? ref.text : payload
  if (text === undefined || text.includes('\0')) return
  return { text: JSON.stringify({ ...ref, text }), bytes: Buffer.byteLength(text) }
}

/** Nur der vom Hauptprozess geprüfte Inhalt geht an stdin. Kein Pfad wird hier erneut geöffnet. */
export function promptText(
  { sessionId, prompt, config, references, contents = [] }: NativeStart,
  skills: ReadonlyMap<string, string> = new Map()
) {
  if (!validOptions(config)) return
  const texts = new Map(contents.map((item) => [item.index, item.text]))
  if (texts.size !== contents.length) return
  const content = []
  let size = 0
  for (const [index, ref] of references.entries()) {
    const block = contextBlock(ref, texts.get(index), skills)
    if (!block) return
    if (!('text' in ref)) texts.delete(index)
    size += block.bytes
    size += block.image?.size ?? 0
    if (size > maxContextBytes) return
    content.push({ type: 'text', text: block.text })
    if (block.image) content.push({ type: 'image', source: block.image.source })
  }
  if (texts.size) return
  content.push({ type: 'text', text: prompt })
  return (
    JSON.stringify({
      type: 'user',
      session_id: sessionId,
      parent_tool_use_id: null,
      message: { role: 'user', content }
    }) + '\n'
  )
}
