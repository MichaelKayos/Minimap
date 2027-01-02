import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import type { AbsolutePath, EntryPath, SessionId } from '../../shared/brands'
import { MAX_PROMPT } from '../../shared/contract/values'
import { permittedNativeProfiles } from '../../shared/sessions/native-provider'
import { identifier, nativeSessionId, providerId } from '../../shared/sessions/native-values'
import type { ProviderUse } from '../../shared/sessions/provider-policy'
import { relativePath } from '../../shared/workflow/paths'
import { parsedJson } from '../../shared/workflow/repo-config'
import { latestReviewVerdict, type ReviewVerdict } from '../../shared/workflow/review-verdict'
import { processLanguage } from '../../shared/i18n/current'
import { catalogueTexts, type PromptTextOf } from '../../shared/prompts/text-of'
import { agentView } from '../ports/data-folder'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { NativeAgentProvider, NativeReply } from '../ports/native-agent-provider'
import { reviewRun } from './harness-review'
import type { RunService } from './session-service'

interface ReviewRequest {
  providerId: v.InferOutput<typeof providerId>
  model: string
  revision: string
  brief: string
  reads: readonly { entry: EntryPath; version: string }[]
  allowed: () => boolean
  signal: AbortSignal
}
interface Report {
  sessionId: SessionId
  revision: string
  verdict: ReviewVerdict
  observations: string[]
  unchecked: string[]
}
const line = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(4000), v.regex(/^[^\r\n\u2028\u2029]+$/))
const report = v.strictObject({
  revision: identifier,
  recommendation: line,
  observations: v.pipe(v.array(line), v.nonEmpty(), v.maxLength(100)),
  unchecked: v.pipe(v.array(line), v.maxLength(100))
})
const denied = { reason: 'permission-required' } as const
const invalid = { reason: 'invalid-result' } as const

function validate(text: string, sessionId: SessionId, revision: string): NativeReply<Report> {
  const parsed = v.safeParse(report, parsedJson(text))
  if (!parsed.success || parsed.output.revision !== revision) return invalid
  const { recommendation, observations, unchecked } = parsed.output
  const verdict = latestReviewVerdict({ comments: recommendation })
  return verdict ? { value: { sessionId, revision, verdict, observations, unchecked } } : invalid
}

type Files = Pick<EnvironmentFiles, 'readText' | 'dataFolder' | 'guarded'>
type Access = (root: AbsolutePath, use: ProviderUse, cwd: AbsolutePath) => boolean

/** Ohne Dienst die Vorgaben des Katalogs in der Sprache des Prozesses. */
const defaultTexts: PromptTextOf = (id) => catalogueTexts(processLanguage())(id)

/** Aufgabe aus dem Katalog, dann das Material als JSON: Es wird nie nach Platzhaltern gelesen. */
function promptOf(task: string, brief: string, revision: string, sources: { entry: EntryPath; text: string }[]) {
  // Das Material ist schon JSON: einmal kodieren, sonst verdoppelt jedes Escape seine Länge.
  const parsed = parsedJson(brief)
  const data = JSON.stringify({ brief: parsed === undefined ? brief : parsed, revision, sources })
  const prompt = task + '\n' + data
  return prompt.length <= MAX_PROMPT ? prompt : undefined
}

async function material(files: Files, root: AbsolutePath, input: ReviewRequest, allowed: () => boolean, task: string) {
  const sources: { entry: EntryPath; text: string }[] = []
  const { brief, revision, reads } = input
  if (!brief.trim() || !v.is(identifier, revision) || reads.length > 50) return
  let remaining = MAX_PROMPT - brief.length
  for (const { entry, version } of reads) {
    if (!allowed() || relativePath(entry) !== entry || remaining <= 0) return
    const read = await agentView(files).readText(root, entry, { maxBytes: remaining })
    if (!allowed() || 'reason' in read || read.version !== version) return
    sources.push({ entry, text: read.text })
    remaining -= read.text.length
  }
  return promptOf(task, brief, revision, sources)
}

/**
 * Nur der Hauptprozess liest die freigegebenen Fassungen. Die Review sieht keinen arbeitenden Chat. `promptText`: die
 * Texte des Katalogs in der Sprache der App mit den Abweichungen (cli-aufrufe/16).
 */
export function independentReview(
  providerFor: (id: ReviewRequest['providerId']) => NativeAgentProvider | undefined,
  files: Files | undefined,
  permits: Access,
  promptText: PromptTextOf = defaultTexts,
  sessionRegister?: RunService
) {
  return async (root: AbsolutePath, input: ReviewRequest): Promise<NativeReply<Report>> => {
    try {
      const request = { ...input, reads: input.reads.map(({ entry, version }) => ({ entry, version })) }
      const { providerId: instanceId, signal, model, revision } = request
      const provider = providerFor(instanceId)
      if (!provider?.review || !files) return { reason: 'unsupported' }
      const use = { instanceId, model, profile: 'read-only', kind: 'native', autonomous: true } as const
      const allowed = () => !signal.aborted && request.allowed() && permits(root, use, root)
      if (!allowed()) return denied
      const capabilities = await provider.capabilities()
      if (!allowed()) return denied
      if ('reason' in capabilities) return capabilities
      if (
        !permittedNativeProfiles(capabilities.value).includes('read-only') ||
        !capabilities.value.models.some((item) => item.id === model)
      )
        return { reason: 'unsupported' }
      const prompt = await material(files, root, request, allowed, promptText('review.independent'))
      if (!allowed()) return denied
      if (!prompt) return { reason: 'invalid-input' }
      const sessionId = v.parse(nativeSessionId, randomUUID())
      return await reviewRun(sessionRegister, root, provider, { sessionId, model, prompt, signal, allowed }, (text) =>
        validate(text, sessionId, revision)
      )
    } catch {
      return { reason: 'unavailable' }
    }
  }
}
