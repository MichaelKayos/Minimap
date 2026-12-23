import type { NativeCapabilities, NativeStart } from '../../../shared/sessions/native-provider'
import { efforts } from '../../../shared/new-session'
import { imageNameOf, maxContextBytes } from '../../../shared/sessions/native-context'
import type { ComposedInput } from '../../../shared/prompts/compose'
import { claudeMessage } from '../../../shared/prompts/encode/claude'
import { imageKindOf, readPromptInput, type PromptInput } from '../../../shared/prompts/input'
import { INTERACTIONS_SERVER, type InteractionsMcpServers } from '../../../shared/interactions/mcp'
import type { ClaudeModes } from './protocol'
import type { SessionServerCommand } from '../../../shared/agent-api/session-server'
import { CLAUDE_SAFE_MODE, claudeChatProfile, claudePrintValues } from '../../../shared/cli-calls/claude'
import { composeCall } from '../../../shared/cli-calls/compose'
import { CLAUDE_CHAT_PROFILES } from '../../../shared/cli-calls/profiles'
import { isCliCallRefusal, stopReasonOf, type CallRequest, type CliCallStop } from '../../../shared/cli-calls/types'
import type { Refused } from '../../../shared/file-problem'
import type { AgentCliOptions, CliCalls } from '../../ports/agent-cli'
import type { ClaudePrintResult } from '../../ports/claude-cli'

const models = ['default', 'sonnet', 'opus', 'haiku']

const none: ClaudeModes = { workspace: false, bypass: false }

type Support = NonNullable<NativeCapabilities['features']['interactions']>

/**
 * Die Fähigkeit „Interaktionen“ (Ticket 10): ohne `--allowedTools` oder ohne Server dieses Builds nicht
 * unterstützt; sonst unbestätigt, bis ein init den Server nennt. Zeigte der letzte Lauf keinen Server oder lehnte
 * die CLI `mcp_set_servers` ab, gilt sie als nicht unterstützt, bis ein späterer Lauf ihn wieder bekommt.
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
/** Was ein Turn über die Werkzeuge der CLI hinaus bekommt. */
interface TurnServers {
  /** Der Server `minimap-interactions` dieses Laufs: `--allowedTools` im Aufruf, der Server über stdin. */
  interactions?: { servers: InteractionsMcpServers } | undefined
  /**
   * Der Server `minimap` der Agenten-API für diesen Turn (agenten-zugriff/11); seine Werkzeuge ohne Rückfrage, denn
   * ob sie etwas dürfen, entscheidet das Tor.
   */
  server?: SessionServerCommand | undefined
  /**
   * `safe-mode` aus `cli-calls.json` (cli-aufrufe/08) setzt `--safe-mode`; er nimmt auch `minimap` aus `--mcp-config`,
   * darum gibt der Aufrufer dann keinen Server (agenten-zugriff/11).
   */
  safeMode?: boolean | undefined
}

/**
 * Die erste Zeile auf stdin eines Laufs mit Interaktionen: die Steueranfrage `mcp_set_servers` mit genau dem Server
 * `minimap-interactions`. Sie wirkt auch unter `--safe-mode`; das Token steht so in keiner Befehlszeile und, weil die
 * Vorschau die Eingabe nur als Platzhalter zeigt, auch in keiner Vorschau (wie die Abfrage von `claude.quota`).
 */
export function serversRequest(servers: InteractionsMcpServers): string {
  const request = { subtype: 'mcp_set_servers', servers }
  return JSON.stringify({ type: 'control_request', request_id: INTERACTIONS_SERVER, request }) + '\n'
}

/**
 * Weg und Werte eines Turns (`sealed`: die werkzeuglose Prüfung, nie mit `minimap-interactions` oder `minimap`); die
 * Argumente setzt der Startdienst aus dem Aufrufkatalog zusammen (cli-aufrufe/02). Mit `interactions` bekommt der
 * Lauf genau die Werkzeuge von `minimap-interactions` (`--allowedTools`) und den Server als erste Zeile der Eingabe
 * (`serversRequest`). Die übrigen Abweichungen legt der Startdienst darüber.
 */
export function printCall(
  start: NativeStart,
  resume: boolean,
  sealed = false,
  { interactions, server, safeMode = false }: TurnServers = {},
  input: ComposedInput = { kind: 'stream-json', value: '' }
): { path: string; request: CallRequest } {
  const servers = sealed ? undefined : interactions?.servers
  return {
    path: sealed ? 'claude.sealed-review' : 'claude.chat',
    request: {
      values: claudePrintValues(start, resume, sealed, { server, interactions: !!servers }),
      ...(!sealed && { profile: claudeChatProfile(start.config) }),
      input: servers ? { ...input, value: serversRequest(servers) + input.value } : input,
      ...(safeMode && { overrides: CLAUDE_SAFE_MODE })
    }
  }
}

/** Ein Lauf über den Startdienst: das Ergebnis des Prozesses oder der Grund, aus dem er nicht startete (cli-aufrufe/08). */
export type NativePrintResult = ClaudePrintResult | Refused<CliCallStop | 'not-installed'>

/**
 * Startet einen Turn über den Startdienst; ein Aufruf, der sich nicht zusammensetzen lässt, startet nicht und behält
 * seinen Grund (`stopReasonOf`), damit der Lauf ihn als Wort nennt.
 */
export async function startPrint(
  calls: Pick<CliCalls, 'start'>,
  { path, request }: ReturnType<typeof printCall>,
  options: AgentCliOptions,
  stdout: (text: string) => void
): Promise<NativePrintResult> {
  const result = await calls.start(path, request, options, stdout)
  return isCliCallRefusal(result) ? { reason: stopReasonOf(result.reason) } : result
}

/** Die Argumente, wie der Startdienst sie zusammensetzt; leer, wenn sich der Aufruf nicht zusammensetzen lässt. */
export function printArgs(start: NativeStart, resume: boolean, sealed = false, servers: TurnServers = {}): string[] {
  const { path, request } = printCall(start, resume, sealed, servers)
  const plan = composeCall(path, request.overrides ?? {}, request)
  return 'reason' in plan ? [] : [...plan.args]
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
