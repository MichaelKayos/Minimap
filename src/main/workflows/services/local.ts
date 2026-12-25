import { childEntry, ROOT_ENTRY, type EntryPath } from '../../../shared/brands'
import { appendComment } from '../../../shared/workflow/markdown'
import { relativePath } from '../../../shared/workflow/paths'
import { appendRow, decisionRow, rowAction } from '../../../shared/workflows/decision-row'
import type { ServiceAction } from '../../../shared/workflows/service'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { SetupRun, SetupShell } from '../../ports/setup-shell'
import { refused, type WorkflowExecution, type WorkflowOutcome } from '../executor'

type ShellAction = Extract<ServiceAction, { kind: 'command' | 'script' }>
type FileAction = Extract<ServiceAction, { kind: 'ticket' | 'file' }>
export type Performed = WorkflowOutcome | { data: unknown }

export interface LocalPorts {
  files: EnvironmentFiles
  shell: SetupShell
}
const maxOutput = 65536

/** Auch ein Verweis innerhalb der Umgebung würde das freigegebene Ziel verändern. */
async function direct(
  files: EnvironmentFiles,
  input: WorkflowExecution,
  path: string,
  leaf: 'folder' | 'file' | 'missing'
) {
  const parts = path.split('/')
  let entry: EntryPath = ROOT_ENTRY
  for (const [index, name] of parts.entries()) {
    const next = childEntry(entry, name)
    if (!next) return false
    entry = next
    const kind = await files.kind(input.environment, entry, { follow: false })
    const expected = index === parts.length - 1 ? leaf : 'folder'
    if ((typeof kind === 'string' ? kind : kind.reason) !== expected) return false
  }
  return true
}

async function allowed(input: WorkflowExecution) {
  if (input.signal?.aborted) return false
  if (input.stillAllowed && !(await input.stillAllowed())) return false
  return !input.signal?.aborted
}
export async function writeLocal(
  { files }: LocalPorts,
  input: WorkflowExecution,
  action: FileAction
): Promise<Performed> {
  const entry = relativePath(action.target)
  const row = rowAction(input.node)
  const line = row && decisionRow(input.run, row)
  if (row && !line) return { kind: 'fail' }
  const creates = action.kind === 'file' && !row
  const expected = creates ? 'missing' : 'file'
  if (!entry || !(await direct(files, input, entry, expected))) return { kind: 'fail' }
  if (input.signal?.aborted) return { kind: 'timeout' }
  if (!(await allowed(input))) return refused(input)
  let denied = false
  async function change(markdown: string | undefined) {
    if (!(await allowed(input))) {
      denied = true
      return undefined
    }
    if (creates) return action.text
    if (markdown === undefined) return undefined
    return row && line ? appendRow(markdown, row.decision.heading, line) : appendComment(markdown, action.text)
  }
  const options = creates ? { expect: 'absent' as const } : {}
  const result = await files.update(input.environment, entry, change, options)
  if (denied) return refused(input)
  if ('reason' in result) return { kind: 'fail' }
  // Ohne passende Tabelle steht die Entscheidung nirgends; das ist kein Erfolg.
  if (row && !result.written) return { kind: 'fail' }
  return { data: { path: entry } }
}

async function folder(files: EnvironmentFiles, input: WorkflowExecution, action: ShellAction) {
  const { cwd } = action
  if (!cwd) return input.environment
  if (!(await direct(files, input, cwd, 'folder'))) return undefined
  const found = await files.resolve(input.environment, cwd)
  return found.kind === 'entry' ? found.target : undefined
}

async function line(files: EnvironmentFiles, input: WorkflowExecution, action: ShellAction) {
  if (action.kind === 'command') return action.target
  const entry = action.cwd ? action.cwd + '/' + action.target : action.target
  if (!(await direct(files, input, entry, 'file'))) return undefined
  // Das Schema erlaubt bei Skripten ausschließlich relative, einfache Node-Dateinamen.
  return 'node ./' + action.target
}

/** Was ein Aufruf ergab; `undefined`: Er begann belegt gar nicht. */
function ended(result: SetupRun, data: string): Performed | undefined {
  if (!('reason' in result)) return result.exitCode === 0 && data.length <= maxOutput ? { data } : { kind: 'unknown' }
  return result.reason !== 'missing' || data ? { kind: 'unknown' } : undefined
}

/** Nur ein belegter Fehlstart vor jeder Ausführung ist sicher wiederholbar. */
async function runCommand(
  input: WorkflowExecution,
  retries: number,
  { invoke, output, withheld }: { invoke: () => Promise<SetupRun>; output: () => string; withheld: () => boolean }
): Promise<Performed> {
  for (let attempt = 0; ; attempt++) {
    if (!(await allowed(input))) return refused(input)
    const result = await invoke()
    if (withheld()) return refused(input)
    const done = ended(result, output())
    if (done) return done
    if (attempt >= retries || !input.stillAllowed) return { kind: 'fail' }
  }
}

/** Geheimnisse bleiben im freigegebenen Aufruf. Eingabewerte sind JSON in einer eigenen Umgebungsvariable. */
export async function launch(
  { files, shell }: LocalPorts,
  input: WorkflowExecution,
  action: ShellAction,
  inputs: string,
  retries: number
): Promise<Performed> {
  const cwd = await folder(files, input, action)
  const command = await line(files, input, action)
  if (!cwd || !command) return { kind: 'fail' }
  if (input.signal?.aborted) return { kind: 'timeout' }
  const env: Record<string, string> = { MINIMAP_INPUTS: inputs }
  for (const [name, value] of input.secrets) env['MINIMAP_SECRET_' + name] = value
  let data = ''
  // Unmittelbar vor dem Start fragt die Shell noch einmal; danach nicht mehr.
  let withheld = false
  const { stillAllowed } = input
  const canLaunch = stillAllowed && (async () => !(withheld = !(await stillAllowed())))
  const invoke = () =>
    shell.run(command, {
      cwd,
      env,
      signal: input.signal,
      waitForClose: true,
      canLaunch,
      timeoutMs: action.timeoutMs,
      output(chunk) {
        if (data.length <= maxOutput) data += chunk.slice(0, maxOutput + 1 - data.length)
      }
    })
  return runCommand(input, retries, { invoke, output: () => data, withheld: () => withheld })
}
