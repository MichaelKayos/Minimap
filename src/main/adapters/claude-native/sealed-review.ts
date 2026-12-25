import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { nativeStart } from '../../../shared/sessions/native-provider'
import type { NativeAgentProvider, NativeReply } from '../../ports/native-agent-provider'
import { loginStop } from './access'
import { readOutput } from './output'
import { inspectClaude } from './protocol'
import { claudeInput, printCall, startPrint } from './request'
import type { CliCalls } from '../../ports/agent-cli'

type Review = NonNullable<NativeAgentProvider['review']>
type Input = Parameters<Review>[0]
const denied = { reason: 'permission-required' } as const

/** Der Prozess erhält keinen Projektpfad. Seine einzige Eingabe ist das freigegebene Material auf stdin. */
async function run(calls: CliCalls, input: Input, cwd: string, signal: AbortSignal): Promise<NativeReply<string>> {
  const { sessionId, model, prompt, allowed } = input
  const draft = v.safeParse(nativeStart, {
    sessionId,
    runId: sessionId,
    config: { cwd, model, profile: 'read-only', effort: null },
    prompt,
    references: []
  })
  if (!draft.success) return { reason: 'invalid-input' }
  const stdin = claudeInput(draft.output)
  if (!stdin) return { reason: 'invalid-input' }
  const abort = new AbortController()
  let text = ''
  // Ohne Hooks akzeptiert der Parser nur eine leere Werkzeugliste und keinerlei Aufrufe.
  const output = readOutput(
    sessionId,
    (part) => {
      text += part
    },
    () => abort.abort()
  )
  let submitted = false
  if (!allowed() || signal.aborted) return denied
  const result = await startPrint(
    calls,
    printCall(draft.output, false, true, undefined, stdin),
    {
      cwd,
      signal: AbortSignal.any([signal, abort.signal]),
      deadline: Date.now() + 10 * 60 * 1000,
      beforeInput: async () => {
        submitted = !signal.aborted && allowed()
        return submitted
      }
    },
    (part) => {
      if (allowed()) output.read(part)
      else abort.abort()
    }
  )
  if (!submitted || signal.aborted || !allowed()) return denied
  const outcome = output.end(result)
  if (abort.signal.aborted || outcome.kind !== 'completed') return { reason: 'invalid-result' }
  return { value: text }
}

/** Unter Windows hält ein eben beendeter Prozess den Ordner kurz fest. Ein Rest verwirft nie das Ergebnis. */
async function cleanUp(folder: string) {
  try {
    await rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  } catch {
    // Der leere Ordner bleibt im Temp-Verzeichnis; das System räumt ihn später ab.
  }
}

export function sealedReview(
  calls: CliCalls | undefined,
  available: () => Promise<boolean>,
  lifetime: AbortSignal
): Review {
  if (!calls?.pipes) return async () => denied
  const execute: Review = async (input) => {
    const signal = AbortSignal.any([lifetime, input.signal])
    if (!input.allowed() || signal.aborted) return denied
    const runtime = await inspectClaude(calls, available, signal, true)
    if (runtime.protocol === 'blocked') return { reason: runtime.reason ?? 'incompatible' }
    if (!input.allowed() || signal.aborted) return denied
    const stop = await loginStop(calls, { deadline: Date.now() + 10_000, signal })
    if (stop) return { reason: stop }
    if (!input.allowed() || signal.aborted) return denied
    const folder = await mkdtemp(join(tmpdir(), 'minimap-review-'))
    try {
      return await run(calls, input, folder, signal)
    } finally {
      await cleanUp(folder)
    }
  }
  return async (input) => {
    try {
      return await execute(input)
    } catch {
      return { reason: 'unavailable' }
    }
  }
}
