/**
 * Minimaps eigene MCP-Werkzeuge in der Schleife (ollama-integration/10, G12): der Werkzeugsatz „extensions“, das
 * Studio-Werkzeug `report_result` und die Inbox-Mail, direkt im Prozess statt über einen MCP-Client. Die Freigabe
 * folgt der Art des Werkzeugs (G3): Lesen ohne, Schreiben, Neuladen und Senden mit Rückfrage, ohne Diff.
 *
 * Ein Werkzeug gibt nie mehr Rechte, als die Session schon hat (G28): Das Register bietet eine Quelle nur an, wenn
 * die Session ihr Recht hat (Erweiterung im Arbeitsordner, Grant des Studios, gebundener Mail-Handler), und jede
 * Quelle prüft es beim Ausführen noch einmal. Das Profil „nur lesen“ nimmt alle mit Freigabe heraus (Schleife).
 */
import * as v from 'valibot'
import {
  EXTENSION_TOOL_NAMES,
  toolDescriptions,
  toolInputs,
  type ExtensionToolAnswer,
  type ExtensionToolName
} from '../../shared/extension-tools/tools'
import type { ToolApproval } from '../../shared/local-agent/tools'
import {
  MAIL_TOOL_NAMES,
  mailToolDescriptions,
  mailToolInputs,
  mailToolSchemas,
  type MailToolName
} from '../../shared/sessions/mail-tools'
import { reportResultTool } from '../../shared/studio/studio-mcp'
import { reportResultSchema } from '../../shared/studio/studio-tool'
import type { ExtensionToolCalls, LocalToolSources, StudioToolCalls, ToolResult, ToolRun } from '../ports/local-tools'
import type { MailToolAction, NativeReply } from '../ports/native-agent-provider'
import { approvalStep, defineTool, refusedStep, stepFor, type LocalTool } from './registry'

/** Die Werkzeuge „extensions“, die schreiben oder die laufende App ändern; die übrigen lesen nur. */
const EXTENSION_WRITES: readonly ExtensionToolName[] = ['scaffold_extension', 'build_extension', 'reload_extension']

/** Ein Grund des Werkzeugs als Text wie über stdio (`refused: <grund>`); das Modell liest ihn als Fehler. */
function refusedText(reason: string, detail?: unknown): ToolResult {
  const text = detail === undefined ? `refused: ${reason}` : `refused: ${reason}\n${JSON.stringify(detail)}`
  return { text, failed: true }
}

const jsonText = (result: unknown): ToolResult => ({ text: JSON.stringify(result ?? { accepted: true }) })

function extensionResult(answer: ExtensionToolAnswer): ToolResult {
  if ('ok' in answer) return jsonText(answer.result)
  // Entzogen zwischen Anbieten und Ausführen (G28): derselbe Grund wie im Register.
  if (answer.reason === 'not-granted') return { reason: 'not-granted' }
  return refusedText(answer.reason, answer.detail)
}

function extensionTools(calls: ExtensionToolCalls): LocalTool[] {
  return EXTENSION_TOOL_NAMES.map((name) => {
    const approval: ToolApproval = EXTENSION_WRITES.includes(name) ? 'required' : 'none'
    return defineTool<unknown>({
      name,
      description: toolDescriptions[name],
      input: toolInputs[name],
      source: 'extensions',
      approval,
      run: (input, context) => stepFor(approval, () => calls.call(context.folder, name, input).then(extensionResult))
    })
  })
}

function studioTools(calls: StudioToolCalls, run: ToolRun): LocalTool[] {
  return [
    defineTool<unknown>({
      ...reportResultTool,
      // Das Studio prüft die Eingabe noch einmal wie am Gateway.
      input: reportResultSchema,
      schema: reportResultTool.inputSchema,
      source: 'studio',
      approval: 'required',
      run: async (input) =>
        approvalStep(async () => {
          const answer = await calls.report(run.sessionId, input)
          return 'ok' in answer ? jsonText(answer.result) : refusedText(answer.reason)
        })
    })
  ]
}

type MailCall = NonNullable<ToolRun['mail']>
const mailReply = (reply: NativeReply<string>): ToolResult =>
  'value' in reply ? { text: reply.value } : refusedText(reply.reason)

function mailAction(name: MailToolName, input: unknown): MailToolAction | undefined {
  if (name === 'minimap_sessions') return { kind: 'list' }
  if (name === 'minimap_status') {
    const read = v.safeParse(mailToolInputs.minimap_status, input)
    return read.success ? { kind: 'status', id: read.output.id } : undefined
  }
  const read = v.safeParse(mailToolInputs.minimap_send, input)
  return read.success ? { kind: 'send', ...read.output } : undefined
}

function mailTools(mail: MailCall): LocalTool[] {
  return MAIL_TOOL_NAMES.map((name) => {
    // Senden gibt einen Auftrag an eine andere Session: Es fragt wie Schreiben (G3, G28).
    const approval: ToolApproval = name === 'minimap_send' ? 'required' : 'none'
    return defineTool<unknown>({
      name,
      description: mailToolDescriptions[name],
      input: mailToolInputs[name],
      schema: mailToolSchemas[name],
      source: 'mail',
      approval,
      async run(input, context) {
        const action = mailAction(name, input)
        // Ohne Kennung des Aufrufs erkennt der Handler keine Wiederholung: kein Aufruf.
        if (!action || !context.callId) return refusedStep(action ? 'failed' : 'invalid-input')
        const callId = context.callId
        return stepFor(approval, () => mail(callId, action).then(mailReply))
      }
    })
  })
}

/** Die Werkzeuge aus Minimaps eigenen Quellen, die die Session `run` jetzt darf. Wirft nie. */
export async function minimapTools(sources: LocalToolSources, run: ToolRun): Promise<LocalTool[]> {
  const { extensions, studio } = sources
  const withExtensions = extensions && (await extensions.available(run.folder).catch(() => false))
  return [
    ...(extensions && withExtensions ? extensionTools(extensions) : []),
    ...(studio?.granted(run.sessionId) ? studioTools(studio, run) : []),
    ...(run.mail ? mailTools(run.mail) : [])
  ]
}
