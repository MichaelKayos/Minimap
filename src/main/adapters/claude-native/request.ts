import type { NativeCapabilities, NativeStart } from '../../../shared/sessions/native-provider'
import { efforts } from '../../../shared/new-session'
import { imageNameOf, maxContextBytes } from '../../../shared/sessions/native-context'
import type { ComposedInput } from '../../../shared/prompts/compose'
import { claudeMessage } from '../../../shared/prompts/encode/claude'
import { imageKindOf, readPromptInput, type PromptInput } from '../../../shared/prompts/input'
import type { ClaudeModes } from './protocol'
import type { SessionServerCommand } from '../../../shared/agent-api/session-server'
import { claudeChatProfile, claudePrintValues } from '../../../shared/cli-calls/claude'
import { CLAUDE_CHAT_PROFILES } from '../../../shared/cli-calls/profiles'
import { isStartRefusal, stopReasonOf, type CallStop, type PerCall } from '../../../shared/cli-calls/types'
import type { Refused } from '../../../shared/file-problem'
import type { AgentCliOptions, AgentCliResult, CliCalls } from '../../ports/agent-cli'

const models = ['default', 'sonnet', 'opus', 'haiku']

const none: ClaudeModes = { workspace: false, bypass: false }

type Support = NonNullable<NativeCapabilities['features']['interactions']>

/**
 * Die Fähigkeit „Interaktionen“ (agenten-zugriff/27): ohne den Server `minimap` nicht unterstützt; sonst unbestätigt,
 * bis ein init ihn mit den Werkzeugen der Interaktionsseiten nennt. Fehlten sie im letzten Lauf, der sie bekommen
 * sollte, gilt sie als nicht unterstützt, bis ein späterer sie wieder bekommt.
 */
export function interactionsFeature(offered: boolean, seen: 'connected' | 'missing' | undefined): Support {
  if (!offered || seen === 'missing') return 'unsupported'
  return seen === 'connected' ? 'confirmed' : 'unconfirmed'
}

export function capabilities(
  projectSkills: boolean,
  version: string,
  approval: boolean,
  modes: ClaudeModes = none,
  interactions: Support = 'unsupported'
): NativeCapabilities {
  const workspace = approval && modes.workspace
  const bypass = approval && modes.bypass
  const profiles: NativeCapabilities['profiles'] = approval ? ['read-only', 'approval'] : ['read-only']
  if (workspace) profiles.push('workspace')
  if (bypass) profiles.push('full')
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
      'command-approval': approval ? 'confirmed' : 'unconfirmed',
      interactions,
      // Minimap bietet der CLI keine Werkzeuge für Arbeitsstände an (kein MCP-Server dafür, Forschung 46): Textweg.
      'work-context-tools': 'unsupported',
      // compact_boundary wird erkannt (isoliert getestet), aber ohne autorisierten echten Nachweis;
      // einen Auftrag mit korreliertem Abschluss bietet Minimap der CLI nicht an (Forschung 46, Ticket 71).
      'compaction-observe': 'unconfirmed',
      'compaction-request': 'unsupported',
      'compaction-completion': 'unsupported'
    }
  }
}

/**
 * Weg und Werte eines Turns (`sealed`: die werkzeuglose Prüfung, nie mit `minimap`); die Argumente und die erste Zeile
 * auf stdin setzt der Startdienst aus dem Aufrufkatalog zusammen (cli-aufrufe/02). `server`: der Server `minimap` der
 * Agenten-API für diesen Turn (agenten-zugriff/11, 27). Die Abweichungen, auch `--safe-mode`, legt der Startdienst
 * darüber.
 */
export function printCall(
  start: NativeStart,
  resume: boolean,
  sealed = false,
  server?: SessionServerCommand,
  input: ComposedInput = { kind: 'stream-json', value: '' }
): { path: string; request: PerCall } {
  return {
    path: sealed ? 'claude.sealed-review' : 'claude.chat',
    request: {
      values: claudePrintValues(start, resume, sealed, server),
      ...(!sealed && { profile: claudeChatProfile(start.config) }),
      input
    }
  }
}

/** Ein Lauf über den Startdienst: das Ergebnis des Prozesses oder der Grund, aus dem er nicht startete (cli-aufrufe/08). */
export type NativePrintResult = AgentCliResult | Refused<CallStop | 'not-installed'>

/**
 * Startet einen Turn oder eine Probe über den Startdienst; ein Aufruf, der sich nicht zusammensetzen lässt, startet
 * nicht und behält seinen Grund (`stopReasonOf`), damit der Lauf ihn als Wort nennt.
 */
export async function startPrint(
  calls: Pick<CliCalls, 'start'>,
  { path, request }: ReturnType<typeof printCall>,
  options: AgentCliOptions,
  stdout: (text: string) => void
): Promise<NativePrintResult> {
  const result = await calls.start(path, request, options, stdout)
  return isStartRefusal(result) ? { reason: stopReasonOf(result.reason) } : result
}

/** Ein Bild aus der Data-URL der Oberfläche: Art nach der Endung, kanonisches base64, passende Signatur. */
function imageOf(name: string, text: string): PromptInput['images'][number] | undefined {
  const ext = name.split('.').at(-1)?.toLowerCase()
  const kind = ext === 'jpg' ? 'jpeg' : ext
  const prefix = 'data:image/' + kind + ';base64,'
  if (!text.startsWith(prefix)) return
  const data = text.slice(prefix.length)
  if (data.length > 4 * Math.ceil(maxContextBytes / 3)) return
  const bytes = Buffer.from(data, 'base64')
  if (bytes.toString('base64') !== data) return
  const found = imageKindOf(bytes)
  return found && found === kind ? { kind: found, bytes } : undefined
}

/** Profile und Unterwahl `shell` nur, wie die Abbildung des Chats sie kennt (cli-aufrufe/28). */
function validOptions({ model, effort, profile, shell }: NativeStart['config']) {
  const rows = CLAUDE_CHAT_PROFILES.filter((row) => row.profile === profile)
  if (!rows.length || (shell && !rows.some((row) => row.shell))) return false
  return models.includes(model) && (effort === null || efforts.some((option) => option === effort))
}

/** Ein Zitat hat keinen Pfad; es steht unter seiner Art. */
const pathOf = (ref: NativeStart['references'][number]) =>
  'entry' in ref ? ref.entry : 'name' in ref ? ref.name : ref.kind

/** Ein Skill braucht seine Anweisungen und keinen gelesenen Inhalt. */
function addSkill(
  input: PromptInput,
  id: string,
  payload: string | undefined,
  skills: ReadonlyMap<string, string>
): boolean {
  const instructions = skills.get(id)
  if (!instructions || payload !== undefined) return false
  input.skills.push({ id, instructions })
  return true
}

/** Ein Bild nur mit lesbarem Inhalt. */
function addImage(input: PromptInput, name: string, payload: string | undefined): boolean {
  const image = payload === undefined ? undefined : imageOf(name, payload)
  if (image) input.images.push(image)
  return !!image
}

/** Legt den Teil eines Verweises in die Eingabe; ohne passenden Inhalt `false`. */
function addPart(
  input: PromptInput,
  ref: NativeStart['references'][number],
  payload: string | undefined,
  skills: ReadonlyMap<string, string>
): boolean {
  if (ref.kind === 'skill') return addSkill(input, ref.id, payload, skills)
  const imageName = imageNameOf(ref)
  if (imageName !== undefined) return addImage(input, imageName, payload)
  const content = 'text' in ref ? ref.text : payload
  if (content === undefined) return false
  const excerpt = ref.kind === 'lines' ? { excerpt: { from: ref.from, to: ref.to } } : {}
  input.references.push({ path: pathOf(ref), ...excerpt, content })
  return true
}

/**
 * Die Eingabe eines Turns aus dem vom Hauptprozess geprüften Inhalt; den Draht baut der Kodierer `claude`. Kein Pfad
 * wird hier erneut geöffnet.
 */
export function claudeInput(
  { sessionId, prompt, config, references, contents = [] }: NativeStart,
  skills: ReadonlyMap<string, string> = new Map()
): ComposedInput | undefined {
  if (!validOptions(config)) return
  const texts = new Map(contents.map((item) => [item.index, item.text]))
  if (texts.size !== contents.length) return
  const input: PromptInput = { text: prompt, references: [], images: [], skills: [] }
  for (const [index, ref] of references.entries()) {
    if (!addPart(input, ref, texts.get(index), skills)) return
    if (!('text' in ref)) texts.delete(index)
  }
  if (texts.size) return
  const read = readPromptInput(input)
  const composed = 'reason' in read ? read : claudeMessage(sessionId, read, references)
  return 'reason' in composed ? undefined : composed
}
