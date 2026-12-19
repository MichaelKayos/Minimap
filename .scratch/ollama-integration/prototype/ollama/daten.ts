// Eine Ollama-Session im echten nativen Chat (NativeChat.vue) mit dem Transport des Clickdummys. Die Antworten
// spielen nach, was die eigene Schleife melden würde: lesen ohne Rückfrage, bearbeiten nach Freigabe mit Diff (G3, G14).
import * as v from 'valibot'
import type { ClickdummyData } from '@clickdummy/kit'
import { contract } from '@src/shared/contract'
import { conversation } from '@src/shared/contract/native'
import { applyNativeEvent, nativeEvent } from '@src/shared/sessions/native-session'
import { accountId } from '@src/shared/sessions/native-values'
import { filledEntry } from '@src/shared/contract/values'
import { sessionIdSchema } from '@src/shared/brands'

export const sessionId = v.parse(sessionIdSchema, '7d1f3c52-0a4e-4b8e-9f61-2c9a5d0e8b17')
export const cwd = '/Users/lea/code/minimap'
export const title = 'Ollama als Anbieter'
const file = 'src/shared/agent-provider.ts'
const before = "export const AGENT_PROVIDER_IDS = ['claude', 'gemini'] as const"
const after = "export const AGENT_PROVIDER_IDS = ['claude', 'gemini', 'ollama'] as const"
const config = { model: 'qwen3:1.7b', cwd, effort: null, profile: 'approval' }

export type Ending = 'open' | 'crash' | 'full'
type Sample = Parameters<ClickdummyData>[0]
type Conversation = v.InferOutput<typeof conversation>

/** Tokens je Lauf für die Zeile „lokal“ (G21); die echte Schleife liest sie aus prompt_eval_count und eval_count. */
export const runTokens = { prompt: 3412, output: 186 }

function fresh(ending: Ending): Conversation {
  return v.parse(conversation, {
    snapshot: {
      phase: 'free',
      sequence: 0,
      lastRun: { runId: '0', config, result: { kind: 'completed' } },
      contextUsage: { used: ending === 'full' ? 8150 : 3598, limit: 8192 },
      providerId: 'ollama',
      accountId: 'local',
      threadId: 'ollama-demo',
      sessionId
    },
    history: []
  })
}

export function installChat(ending: Ending): ClickdummyData {
  return (sample: Sample) => {
    const value = fresh(ending)
    const { answer, emit } = sample
    let sequence = 0
    function turn(commandId: string, prompt: string) {
      const item = v.parse(conversation.entries.history.item, { commandId, prompt, references: [], events: [] })
      value.history.push(item)
      return (body: object, publish = false) => {
        const event = v.parse(nativeEvent, { sessionId, runId: commandId, sequence: ++sequence, ...body })
        const next = applyNativeEvent(value.snapshot, event)
        if ('reason' in next) throw Error(next.reason)
        value.snapshot = next
        item.events.push(event)
        if (publish) emit(contract.native.updated, event)
      }
    }
    const first = turn('1', 'Wo legt Minimap fest, welche Anbieter es kennt?')
    first({ kind: 'started', config })
    first({
      kind: 'tool',
      tool: {
        actionId: 'search-1',
        action: 'read',
        exploration: 'search',
        status: 'completed',
        provenance: 'provider',
        target: 'AGENT_PROVIDER_IDS',
        output: { text: file + ':4\n' + before, truncated: false }
      }
    })
    first({
      kind: 'text-delta',
      text: 'In `' + file + '`. Die Liste `AGENT_PROVIDER_IDS` nennt heute `claude` und `gemini`.'
    })
    first({ kind: 'completed' })

    const second = turn('2', 'Nimm Ollama in die Liste auf.')
    second({ kind: 'started', config })
    second({
      kind: 'tool',
      tool: {
        actionId: 'read-1',
        action: 'read',
        exploration: 'read',
        status: 'completed',
        provenance: 'provider',
        target: file,
        output: { text: '1  import * as v from …\n4  ' + before, truncated: false }
      }
    })
    if (ending === 'crash') second({ kind: 'failed', reason: 'connection-lost', reusable: false })
    else if (ending === 'full') second({ kind: 'failed', reason: 'invalid', reusable: false })
    else {
      second({ kind: 'text-delta', text: 'Ich ergänze `ollama` in der Liste.' })
      second({
        kind: 'requested',
        request: {
          kind: 'file',
          actionId: 'edit-1',
          requestId: 'edit-1',
          subject: file,
          change: { operation: 'edit', preview: '- ' + before + '\n+ ' + after }
        }
      })
    }
    answer(contract.native.answer, (input) => {
      if (input.requestId !== 'edit-1') return { reason: 'wrong-request' }
      second({ kind: 'resolved', decision: input.decision, requestId: input.requestId, actionId: input.actionId }, true)
      if (input.decision === 'approve') {
        second(
          {
            kind: 'tool',
            tool: {
              actionId: 'edit-1',
              action: 'file',
              status: 'completed',
              provenance: 'provider',
              target: file,
              diff: { text: '@@ -4 +4 @@\n-' + before + '\n+' + after, coverage: 'complete', base: null }
            }
          },
          true
        )
        second({ kind: 'text-delta', text: 'Erledigt. `ollama` steht jetzt in der Liste.' }, true)
      }
      second({ kind: 'completed' }, true)
      return { value: true }
    })
    answer(contract.native.interrupt, () => {
      second({ kind: 'interrupted' }, true)
      return { value: true }
    })
    answer(contract.native.snapshot, () => ({ value }))
    answer(contract.native.connection, () => ({ state: 'ready', subscription: true, accountId: v.parse(accountId, 'local') }))
    answer(contract.native.folders, () => ({ value: [{ key: 'root', path: cwd, busy: false }] }))
    answer(contract.native.files, () => ({ value: v.parse(v.array(filledEntry), [file, 'README.md', 'AGENTS.md']) }))
    answer(contract.native.saveDraft, () => ({ value: true }))
    answer(contract.native.skills, () => ({ reason: 'unsupported' }))
    answer(contract.native.inventory, () => ({ reason: 'unsupported' }))
    answer(contract.native.capabilities, () => ({
      value: {
        version: '0.40.24',
        models: [{ id: 'qwen3:1.7b', efforts: [], defaultEffort: null, images: false }],
        profiles: ['read-only', 'approval'],
        features: {
          stream: 'confirmed',
          references: 'confirmed',
          steer: 'unsupported',
          skills: 'unsupported',
          attachments: 'unsupported',
          'file-approval': 'confirmed'
        }
      }
    }))
  }
}
