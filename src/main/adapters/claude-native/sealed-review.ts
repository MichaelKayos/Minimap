import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as v from 'valibot'
import { nativeStart } from '../../../shared/sessions/native-provider'
import type { NativeAgentProvider, NativeReply } from '../../ports/native-agent-provider'
import { checkAccess, type Print } from './access'
import { readOutput } from './output'
import { inspectClaude } from './protocol'
import { printArgs, promptText } from './request'

type Review = NonNullable<NativeAgentProvider['review']>
type Input = Parameters<Review>[0]
const denied = { reason: 'permission-required' } as const

/** Der Prozess erhält keinen Projektpfad. Seine einzige Eingabe ist das freigegebene Material auf stdin. */
async function run(print: Print, input: Input, cwd: string, signal: AbortSignal): Promise<NativeReply<string>> {
  const { sessionId, model, prompt, allowed } = input
  const draft = v.safeParse(nativeStart, {
    sessionId,
    runId: sessionId,
    config: { cwd, model, profile: 'read-only', effort: null },
    prompt,
    references: []
  })
  if (!draft.success) return { reason: 'invalid-input' }
  const stdin = promptText(draft.output)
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
  const result = await print(
    printArgs(draft.output, false, true),
    {
      cwd,
      stdin,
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
  print: Print | undefined,
  available: () => Promise<boolean>,
  lifetime: AbortSignal
): Review {
  const execute: Review = async (input) => {
    const signal = AbortSignal.any([lifetime, input.signal])
    if (!print || !input.allowed() || signal.aborted) return denied
    const runtime = await inspectClaude(print, available, signal, true)
    if (runtime.protocol === 'blocked') return { reason: runtime.reason ?? 'incompatible' }
    if (!input.allowed() || signal.aborted) return denied
    const auth = await checkAccess(print, available, signal)
    if (auth.state !== 'ready') return { reason: auth.reason }
    if (!input.allowed() || signal.aborted) return denied
    const folder = await mkdtemp(join(tmpdir(), 'minimap-review-'))
    try {
      return await run(print, input, folder, signal)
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
