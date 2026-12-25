import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import * as v from 'valibot'
import { parsedJson } from '../../../shared/workflow/repo-config'
import { codexProbeValues } from '../../../shared/cli-calls/codex'
import type { CliCalls } from '../../ports/agent-cli'

export const qualified = '0.175.0'
export type Evidence = 'approval' | 'read-only' | 'blocked'
const ref = v.object({ $ref: v.string() })
const protocol = v.object({
  definitions: v.record(v.string(), v.unknown()),
  oneOf: v.array(
    v.object({ properties: v.object({ method: v.object({ enum: v.array(v.string()) }), params: v.unknown() }) })
  )
})
type Document = v.InferOutput<typeof protocol>
const params = v.object({
  properties: v.record(v.string(), v.unknown()),
  required: v.optional(v.array(v.string()), [])
})
const nullableRef = v.object({ anyOf: v.array(v.unknown()) })
const choices = v.object({ enum: v.array(v.string()) })
const variants = v.object({ oneOf: v.array(v.unknown()) })
const readOnly = v.object({
  properties: v.object({
    type: v.object({ enum: v.strictTuple([v.literal('readOnly')]) }),
    networkAccess: v.object({ type: v.literal('boolean'), default: v.literal(false) })
  })
})
function pointsTo(value: unknown, name: string) {
  return v.is(ref, value) && value.$ref === '#/definitions/' + name
}
function optionalRef(value: unknown, name: string) {
  return v.is(nullableRef, value) && value.anyOf.some((item) => pointsTo(item, name))
}
function method(document: Document, name: string, definition: string, fields: string[], sending = false) {
  const rows = document.oneOf.filter((item) => item.properties.method.enum.includes(name))
  if (rows.length !== 1 || !pointsTo(rows[0]?.properties.params, definition)) return false
  const shape = v.safeParse(params, document.definitions[definition])
  if (!shape.success || fields.some((key) => !Object.hasOwn(shape.output.properties, key))) return false
  // Neue optionale Felder sind zulässig, neue Pflichtfelder würden den Aufruf ändern.
  return !sending || shape.output.required.every((key) => fields.includes(key))
}
function sandbox(def: Document['definitions']) {
  const mode = def['SandboxMode']
  const approval = def['AskForApproval']
  const policy = def['SandboxPolicy']
  if (!v.is(choices, mode) || !mode.enum.includes('read-only')) return false
  if (!v.is(variants, approval) || !approval.oneOf.some((item) => v.is(choices, item) && item.enum.includes('never')))
    return false
  if (!v.is(variants, policy) || !policy.oneOf.some((item) => v.is(readOnly, item))) return false
  return ['ThreadStartParams', 'ThreadResumeParams', 'TurnStartParams'].every((key) => {
    const data = v.safeParse(params, def[key])
    if (!data.success) return false
    const props = data.output.properties
    return (
      optionalRef(props['approvalPolicy'], 'AskForApproval') &&
      (key === 'TurnStartParams'
        ? optionalRef(props['sandboxPolicy'], 'SandboxPolicy')
        : optionalRef(props['sandbox'], 'SandboxMode'))
    )
  })
}
function requests(d: Document) {
  const context = ['cwd', 'approvalPolicy', 'modelProvider', 'sandbox']
  return (
    sandbox(d.definitions) &&
    method(d, 'initialize', 'InitializeParams', ['clientInfo'], true) &&
    method(d, 'thread/start', 'ThreadStartParams', context, true) &&
    method(d, 'thread/resume', 'ThreadResumeParams', [...context, 'threadId'], true) &&
    method(d, 'model/list', 'ModelListParams', ['limit'], true) &&
    method(
      d,
      'turn/start',
      'TurnStartParams',
      ['threadId', 'input', 'model', 'cwd', 'approvalPolicy', 'sandboxPolicy'],
      true
    ) &&
    method(d, 'turn/interrupt', 'TurnInterruptParams', ['threadId', 'turnId'], true)
  )
}
function approvals(d: Document) {
  const keys = ['threadId', 'turnId', 'itemId']
  return (
    method(d, 'item/commandExecution/requestApproval', 'CommandExecutionRequestApprovalParams', keys) &&
    method(d, 'item/fileChange/requestApproval', 'FileChangeRequestApprovalParams', keys)
  )
}
function inspectProtocol(client: unknown, notifications: unknown, server: unknown): Evidence {
  if (!v.is(protocol, client) || !requests(client)) return 'blocked'
  if (
    !v.is(protocol, notifications) ||
    !method(notifications, 'turn/completed', 'TurnCompletedNotification', ['threadId', 'turn']) ||
    !method(notifications, 'item/agentMessage/delta', 'AgentMessageDeltaNotification', ['threadId', 'turnId', 'delta'])
  )
    return 'blocked'
  return v.is(protocol, server) && approvals(server) ? 'approval' : 'read-only'
}

async function document(directory: string, name: string) {
  const path = join(directory, name + '.json')
  const file = await stat(path)
  if (!file.isFile() || file.size > 2 * 1024 * 1024) return
  return parsedJson(await readFile(path, 'utf8'))
}

// Lokale Schemaausgabe ohne Zugang, Anfrage an ein Modell oder Lesen von Benutzerthreads.
export async function probeProtocol(
  { prepare }: Pick<CliCalls, 'prepare'>,
  file: string,
  root: string
): Promise<Evidence> {
  const base = resolve(root)
  const path = await mkdtemp(join(base, 'protocol-'))
  if (dirname(path) !== base) return 'blocked'
  try {
    // Das Profil der Probe ist der leere Zielordner, ohne Anmeldung; sie läuft mit dem geprüften Programm.
    const probe = await prepare('codex.probe', {
      values: codexProbeValues('schema', path),
      env: { CODEX_HOME: path, ACCESS_TOKEN: '' }
    })
    if ('reason' in probe || probe.program !== file) return 'blocked'
    await promisify(execFile)(file, [...probe.args], {
      env: probe.environment,
      cwd: path,
      windowsHide: true,
      timeout: 10000
    })
    const [client, notifications, server] = await Promise.all(
      ['ClientRequest', 'ServerNotification', 'ServerRequest'].map((name) => document(path, name))
    )
    return inspectProtocol(client, notifications, server)
  } finally {
    await rm(path, { recursive: true, force: true })
  }
}
