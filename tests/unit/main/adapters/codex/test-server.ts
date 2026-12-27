import { vi } from 'vitest'
import * as v from 'valibot'
import { nativeOpen } from '@src/shared/sessions/native-provider'
import { nativeEvent, type NativeEvent } from '@src/shared/sessions/native-session'
import { createCodex } from '@src/main/adapters/codex/provider'
import type { Pipe } from '@src/main/adapters/codex/process'
import { asObject } from '@src/shared/util/as-object'
export const open = v.parse(nativeOpen, {
  sessionId: '9619764f-f1d9-4cd7-b875-572bc7b69a48',
  accountId: 'one',
  cwd: 'C:/code'
})
export const config = { cwd: open.cwd, model: 'gpt-6.2-sol', profile: 'read-only', effort: 'low' }
/** Codex meldet Sandbox und Freigaben des Threads zurück, die Sandbox als Richtlinie (Q43). */
const sandboxAnswer: Record<string, string> = { 'read-only': 'readOnly', 'workspace-write': 'workspaceWrite' }
const threadAnswer = (params: Record<string, unknown>) => ({
  approvalPolicy: params['approvalPolicy'],
  sandbox: { type: sandboxAnswer[String(params['sandbox'])], networkAccess: false }
})
const openedThread = (params: Record<string, unknown>) => ({
  cwd: open.cwd,
  ...threadAnswer(params),
  thread: { id: 'thread', modelProvider: 'openai_chatgpt_plan', status: { type: 'idle' }, turns: [] }
})
/** Die Antwort je Methode; jede andere bekommt `{}`. */
const REPLIES: Record<string, (inputModalities: string[], params: Record<string, unknown>) => Record<string, unknown>> =
  {
    initialize: () => ({ userAgent: 'test', platformOs: 'windows', platformFamily: 'windows' }),
    'thread/list': () => ({
      data: [{ id: 'ext', cwd: open.cwd, name: 'Beispiel', modelProvider: 'openai_chatgpt_plan' }],
      nextCursor: null
    }),
    'model/list': (inputModalities) => ({
      data: [
        {
          model: config.model,
          inputModalities,
          defaultReasoningEffort: 'low',
          supportedReasoningEfforts: [{ reasoningEffort: 'low' }]
        }
      ]
    }),
    'skills/list': () => ({
      data: [
        {
          cwd: open.cwd,
          skills: [
            { name: 'example', enabled: true, path: 'C:/code/.agents/skills/example/SKILL.md' },
            { name: 'other', enabled: false, path: 'C:/code/.agents/skills/other/SKILL.md' }
          ]
        }
      ]
    }),
    'thread/start': (_modalities, params) => openedThread(params),
    'thread/resume': (_modalities, params) => openedThread(params),
    'mcpServerStatus/list': () => ({
      data: [{ name: 'minimap', runtimeStatus: 'connected', tools: { view_show: {} } }]
    }),
    'turn/steer': () => ({ turnId: 'turn' }),
    'turn/start': () => ({ turn: { id: 'turn' } })
  }
const reply = (
  method: unknown,
  inputModalities: string[],
  params: Record<string, unknown> = {}
): Record<string, unknown> => REPLIES[String(method)]?.(inputModalities, params) ?? {}
interface Runtime {
  exited: Promise<void>
  thread: Record<string, unknown>
  /** Ersetzt Teile der Antwort auf `thread/start` und `thread/resume`. */
  answer?: Record<string, unknown>
  /** Codex kennt keinen Verlauf: `thread/resume` scheitert wie gemessen (`research/codex-thread-profil.md`). */
  noRollout?: boolean
  /** Der Prozess endet beim Empfang von `turn/start`, ohne Antwort: Ob die Nachricht ankam, ist unklar. */
  endsOnTurn?: boolean
  claim: Pipe['claim']
  markWriter?: Pipe['markWriter']
  /** Der Server `minimap`, den die App diesem App Server gab. */
  minimap?: Pipe['minimap']
  /** Was `mcpServerStatus/list` nach und nach antwortet; danach der verbundene Server der App. */
  statuses?: Record<string, unknown>[]
}
/** Die Antwort auf `thread/resume` mit dem Zustand des Threads, auf `thread/*` mit ersetzten Teilen (`answer`). */
function threadReply(method: unknown, result: Record<string, unknown>, runtime: Runtime) {
  if (method === 'thread/resume') Object.assign(asObject(result['thread']), runtime.thread)
  if (method === 'mcpServerStatus/list') return runtime.statuses?.shift() ?? result
  return runtime.answer && String(method).startsWith('thread/') ? { ...result, ...runtime.answer } : result
}
function fixture(images: boolean, runtime: Runtime) {
  const inputModalities = images ? ['text', 'image'] : ['text']
  const sent: Record<string, unknown>[] = []
  let notify!: (line: string) => void
  let end!: () => void
  const send = (method: string, params: unknown, id?: number) => notify(JSON.stringify({ method, params, id }))
  const pipe: Pipe = {
    exited: runtime.exited,
    claim: runtime.claim,
    markWriter: runtime.markWriter ?? (async () => ({ dispose: vi.fn() })),
    ...(runtime.minimap && { minimap: runtime.minimap }),
    close: vi.fn(),
    listen(line, finish) {
      notify = line
      end = finish
    },
    send(line) {
      const data = asObject(JSON.parse(line))
      sent.push(data)
      if (!data['id'] || !data['method']) return
      if (runtime.endsOnTurn && data['method'] === 'turn/start') return end()
      if (runtime.noRollout && data['method'] === 'thread/resume') {
        const error = { code: -32600, message: 'no rollout found for thread id thread' }
        notify(JSON.stringify({ id: data['id'], error }))
        return
      }
      const result = threadReply(
        data['method'],
        reply(data['method'], inputModalities, asObject(data['params'])),
        runtime
      )
      notify(JSON.stringify({ id: data['id'], result }))
    }
  }
  return { pipe, sent, send, end: () => end() }
}
export const bound = { threadId: 'thread', turnId: 'turn' }
export function setup(
  approval = false,
  images = false,
  workspace = false,
  isolatedProfile?: (account: string, token: string) => Promise<boolean>
) {
  const instances: ReturnType<typeof fixture>[] = []
  const runtime: Runtime = { exited: Promise.resolve(), thread: {}, claim: async () => true }
  const events: NativeEvent[] = []
  const emit = (event: NativeEvent) => events.push(v.parse(nativeEvent, event))
  let token = 'opaque'
  const models = vi.fn(async () => ({ value: [config.model] }))
  const current = async () => ({ token, account: 'one' })
  const connect = vi.fn(async () => {
    const server = fixture(images, runtime)
    instances.push(server)
    return server.pipe
  })
  const binary = { verified: true, version: '0.175.0', approval, workspace }
  const provider = createCodex({
    ...(isolatedProfile && { isolatedProfile }),
    access: {
      current,
      signIn: current,
      cancel: vi.fn(),
      signingIn: () => false,
      signOut: async () => ({ reason: 'signed-out' })
    },
    server: async () => ({ ...binary, connect }),
    version: 'version',
    models
  })
  return {
    provider,
    runtime,
    binary,
    connect,
    models,
    events,
    emit,
    latest: () => instances.at(-1)!,
    /** Alles, was an die App Server ging, über alle Prozesse. */
    allSent: () => instances.flatMap((server) => server.sent),
    rotate: () => {
      token = 'new'
    }
  }
}
