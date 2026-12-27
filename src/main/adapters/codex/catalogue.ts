import * as v from 'valibot'
import { qualified } from './protocol'
import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import { identifier } from '../../../shared/sessions/native-values'
import type { NativeReply } from '../../ports/native-agent-provider'
import { resource } from './identity'
import type { Rpc } from './rpc'

const listed = v.object({ models: v.array(v.object({ slug: identifier, visibility: v.string() })) })
const catalog = v.object({
  data: v.array(
    v.object({
      model: identifier,
      inputModalities: v.optional(v.array(v.string())),
      supportedReasoningEfforts: v.array(v.object({ reasoningEffort: identifier })),
      defaultReasoningEffort: v.nullish(identifier)
    })
  )
})

export async function planModels(token: string): Promise<NativeReply<string[]>> {
  try {
    const response = await fetch(resource + '/models', {
      headers: { Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(15000),
      redirect: 'error'
    })
    if (response.status === 401) return { reason: 'revoked' }
    if (response.status === 403) return { reason: 'not-entitled' }
    if (response.status === 429) return { reason: 'rate-limited' }
    if (!response.ok) return { reason: 'offline' }
    const data = v.safeParse(listed, await response.json())
    if (!data.success) return { reason: 'invalid-result' }
    const models = data.output.models.filter((item) => item.visibility === 'list').map((item) => item.slug)
    return models.length ? { value: models } : { reason: 'not-entitled' }
  } catch {
    return { reason: 'offline' }
  }
}

export async function codexCapabilities(
  rpc: Rpc,
  version: string,
  allowed: string[]
): Promise<NativeReply<NativeCapabilities>> {
  const response = await rpc.call('model/list', { limit: 100 })
  if ('reason' in response) return response
  const result = v.safeParse(catalog, response.value)
  if (!result.success) return { reason: 'invalid-result' }
  const models = result.output.data
    .filter((item) => allowed.includes(item.model))
    .map((item) => {
      const efforts = item.supportedReasoningEfforts.map((e) => e.reasoningEffort)
      const effort = item.defaultReasoningEffort
      const images = item.inputModalities?.includes('image') ? { images: true } : {}
      return { id: item.model, ...images, efforts, defaultEffort: effort && efforts.includes(effort) ? effort : null }
    })
  if (!models.length) return { reason: 'not-entitled' }
  return {
    value: {
      version,
      models,
      profiles: ['read-only'],
      features: {
        stream: 'confirmed',
        interrupt: 'confirmed',
        steer: version === qualified ? 'confirmed' : 'unconfirmed',
        resume: 'confirmed',
        sandbox: 'confirmed',
        'command-approval': 'unconfirmed',
        'file-approval': 'unconfirmed',
        skills: version === qualified ? 'confirmed' : 'unconfirmed',
        references: 'confirmed',
        attachments: 'confirmed',
        // Bis ein qualifizierter Server sie anbietet (agent-driven-interactions/41, 25).
        interactions: 'unsupported',
        // Kein nachgewiesener Werkzeugweg für Arbeitsstände im App Server (Forschung 46): Textweg.
        'work-context-tools': 'unsupported',
        // thread/compacted und contextCompaction werden erkannt (isoliert getestet), aber ohne autorisierten
        // echten Nachweis; kein nachgewiesener Auftrag mit korreliertem Abschluss (Forschung 46, Ticket 71).
        'compaction-observe': 'unconfirmed',
        'compaction-request': 'unsupported',
        'compaction-completion': 'unsupported'
      }
    }
  }
}
