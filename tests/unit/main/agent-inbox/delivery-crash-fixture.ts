import { createHash, randomUUID } from 'node:crypto'
import { appendFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { inboxJournal } from '@src/main/adapters/app-data/inbox-journal'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { DeliveryEngine } from '@src/main/agent-inbox/delivery-engine'
import { loadDeliveryJournal } from '@src/main/agent-inbox/delivery-journal'
import { createInboxScanner } from '@src/main/agent-inbox/scan'
import { createInboxThreadWriter } from '@src/main/agent-inbox/thread-writer'
import type { DeliveryRuntime } from '@src/main/agent-inbox/delivery-turn'
import { writeInboxAnswer } from '@src/main/agent-inbox/write-answer'
import { absolutePath } from '@src/shared/brands'
import type { ChatDraft } from '@src/shared/agent-inbox/chat-writes'
import type { TurnEvent, TurnInput } from '@src/shared/agent-provider'
import { inboxProviders } from '@tests/fakes/provider-turns'

const writer = createInboxThreadWriter(environmentFiles)

export type CrashProvider = 'claude-code' | 'codex' | 'ollama' | 'gemini'

/** Der echte Adapter des Anbieters über seiner simulierten Gegenseite, mit demselben Modell wie der Ersatz. */
function turnsOf(provider: CrashProvider, folder: string, act: (agentId: string) => TurnEvent) {
  let current = ''
  const { turns } = inboxProviders
    .find((entry) => entry.provider === provider)!
    .bench(() => {
      const event = act(current)
      return event.kind === 'result' ? { ...event.decision } : 'permission'
    }, folder)
  return (input: TurnInput, signal: AbortSignal) => {
    current = input.agentId
    return turns.startTurn(input, signal)
  }
}

interface Row {
  status?: string
  approvalId?: string
}
const firstRow = (line: string): Row => (JSON.parse(line) as { deliveries?: Row[] }).deliveries?.[0] ?? {}
const startsTurn = ({ status, approvalId }: Row): boolean => status === 'running' && !approvalId

/** Wo der Auftrag mit dieser Zeile steht. Die zweite „running“ hält die Session fest, die der Anbieter bestätigt hat (`noteSession`). */
function phaseOf({ status, approvalId }: Row, running: number): string | undefined {
  if (status !== 'running') return status
  if (approvalId) return 'approval'
  return running > 1 ? 'session' : status
}

export async function crashFixture(directory: string, boundary?: string, provider: CrashProvider = 'claude-code') {
  const cut = boundary?.split(':').at(-1)
  const permission = boundary?.startsWith('permission:')
  const delegation = boundary?.startsWith('delegate:')
  const bundle = boundary?.startsWith('bundle:')
  const root = absolutePath(join(directory, 'project'))
  const journal = inboxJournal((...parts) => absolutePath(join(directory, ...parts)))
  let running = 0
  const open = async () => {
    const file = await journal(root)
    if (!cut || 'reason' in file) return file
    return {
      ...file,
      async append(line: string) {
        const row = firstRow(line)
        if (startsTurn(row)) running++
        const phase = phaseOf(row, running)
        if (cut === 'torn-' + phase) {
          const name = createHash('sha256').update(root).digest('hex') + '.jsonl'
          await appendFile(join(directory, 'agent-inbox', name), line.slice(0, -1), { flush: true })
          await crashAt(cut, 'torn-' + phase)
        }
        await crashAt(cut, 'before-' + phase)
        const result = await file.append(line)
        if ('ok' in result) await crashAt(cut, 'after-' + phase)
        return result
      }
    }
  }
  const recovered = await loadDeliveryJournal(open, root)
  if ('reason' in recovered) throw new Error(recovered.reason)
  const starts: string[] = []
  function act(agentId: string): TurnEvent {
    if (permission) return { kind: 'failure', reason: 'permission-required' }
    if (delegation)
      return { kind: 'result', decision: { kind: 'delegate', target: 'agent:relay', body: 'Bitte weiter prüfen' } }
    if (agentId === 'relay') return { kind: 'result', decision: { kind: 'no_reply' } }
    return { kind: 'result', decision: { kind: 'reply', body: 'Gespeicherte Antwort' } }
  }
  const turns = turnsOf(provider, join(directory, 'verläufe'), act)
  const runtime: DeliveryRuntime = {
    now: Date.now,
    uuid: randomUUID,
    // Zwei wartende Nachrichten genügen; das Ruhefenster selbst prüft `delivery-bundling.test.ts`.
    bundling: { quietMs: 0, longestMs: 0, count: 2, bytes: 20_000 },
    provider: {
      authStatus: async () => 'signed-in',
      turns: {
        async *startTurn(input, signal) {
          starts.push(input.deliveryId)
          yield* turns(input, signal)
        }
      }
    },
    async writeAnswer(path, answer, live) {
      await crashAt(cut, 'before-answer')
      const result = await writeInboxAnswer(writer, path, answer, live)
      if ('ok' in result) await crashAt(cut, 'after-answer')
      return result
    }
  }
  const engine = new DeliveryEngine(root, recovered, runtime, () => undefined)
  const scan = createInboxScanner(environmentFiles, root)
  await engine.initialize()
  engine.resume()
  return {
    engine,
    starts,
    async seed() {
      const agents = join(root, '.minimap', 'agents')
      await mkdir(agents, { recursive: true })
      const profile = (id: string, targets: string) =>
        writeFile(
          join(agents, id + '.md'),
          '---\nschema_version: 1\nid: ' +
            id +
            '\nname: Prüfung\nprovider: ' +
            provider +
            '\nactivation: addressed\nallowed_targets: [' +
            targets +
            ']\n---\n'
        )
      await profile('tester', 'human:owner, agent:relay')
      if (delegation) await profile('relay', 'agent:tester')
      const question: ChatDraft = {
        body: 'Bitte prüfen',
        to: ['agent:tester'],
        kind: 'question',
        expectsResponse: true,
        references: []
      }
      const created = await writer.create(
        root,
        delegation
          ? { ...question, to: ['agent:tester', 'agent:relay'], expectsResponse: false, mode: 'addressed' }
          : { ...question, mode: 'addressed' }
      )
      if ('reason' in created) throw new Error(created.reason)
      if (delegation || bundle) {
        const sent = await writer.send(root, { ...question, threadId: created.id })
        if ('reason' in sent) throw new Error(sent.reason)
      }
    },
    async observe(isNew: boolean) {
      const { threads, profiles, diagnostics } = await scan()
      await engine.observe({
        revision: 1,
        baseline: 1,
        checkout: null,
        profiles,
        diagnostics,
        threads: threads.map((thread) => ({
          ...thread,
          messages: thread.messages.map((message) => ({ ...message, isNew }))
        }))
      })
      return threads.flatMap(({ messages }) => messages)
    }
  }
}

async function crashAt(boundary: string | undefined, reached: string): Promise<void> {
  if (boundary !== reached) return
  // Der Elternprozess beendet das Kind ohne dessen Aufräumlogik.
  process.stdout.write('Persistenzgrenze erreicht\n')
  await new Promise<void>(() => {
    setInterval(() => {}, 1_000)
  })
}
