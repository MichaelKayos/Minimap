import * as v from 'valibot'
import { containsPath, type PathPlatform } from '../../shared/path-containment'
import {
  environmentPolicy,
  permitsProvider,
  limitOffer,
  type EnvironmentPolicy,
  type ProviderUse
} from '../../shared/sessions/provider-policy'
import type { OfferRequest, ProviderOffer } from '../../shared/sessions/provider-offer'
import type { AgentTurns } from '../ports/agent-provider'
import { APP_FILES, type AppData } from '../ports/app-data'

const denied: EnvironmentPolicy = { trusted: false }

// Nur der Nutzerdatenordner der App darf Vertrauen erteilen. Eine unlesbare
// Regel sperrt den Start, ohne das Öffnen des Projekts oder den Verlauf zu sperren.
function localRules(data: Pick<AppData, 'readChecked'>, platform: PathPlatform, root: string, cwd: string) {
  const read = data.readChecked(APP_FILES.providerPolicy)
  if (!read.ok) return [denied]
  if (read.value === undefined) return []
  const rules: EnvironmentPolicy[] = []
  for (const [folder, raw] of Object.entries(read.value)) {
    if (!containsPath(folder, folder, platform)) return [denied]
    if (!containsPath(folder, root, platform) && !containsPath(folder, cwd, platform)) continue
    const parsed = v.safeParse(environmentPolicy, raw)
    rules.push(parsed.success ? parsed.output : denied)
  }
  return rules
}

export function createProviderPolicy(
  data: Pick<AppData, 'readChecked'>,
  platform: PathPlatform,
  backgroundId: string,
  enabled?: (use: ProviderUse) => boolean,
  developmentReady: () => boolean = () => true
) {
  const rules = (root: string, cwd = root) => localRules(data, platform, root, cwd)
  const permitted = (root: string, use: ProviderUse, cwd = root) =>
    (!enabled || enabled(use)) && rules(root, cwd).every((rule) => permitsProvider(rule, use))
  const allows = (root: string, use: ProviderUse, cwd = root) => developmentReady() && permitted(root, use, cwd)
  const terminal = (root: string, cwd = root, model?: string, instanceId = backgroundId) =>
    allows(root, { instanceId, kind: 'terminal', model }, cwd)
  const automation = (root: string, cwd = root, model?: string, instanceId = backgroundId) =>
    allows(root, { instanceId, kind: instanceId === backgroundId ? 'terminal' : 'turn', autonomous: true, model }, cwd)
  function turns(provider: AgentTurns, instanceId = backgroundId): AgentTurns {
    return {
      async *startTurn(input, signal) {
        if (!allows(input.cwd, { instanceId, kind: 'turn', model: input.model, autonomous: true })) {
          yield { kind: 'failure', reason: 'permission-required' }
          return
        }
        yield* provider.startTurn(input, signal)
      }
    }
  }
  async function offer(root: string, input: OfferRequest, probe: () => Promise<ProviderOffer>): Promise<ProviderOffer> {
    const use = {
      instanceId: input.instanceId,
      kind: input.kind,
      model: input.options?.model,
      profile: input.kind === 'native' ? input.options?.profile : undefined,
      preview: !input.options
    }
    if (!allows(root, use)) return { reason: 'permission-required' }
    const reply = await probe()
    const current = rules(root)
    if (!current.every((rule) => permitsProvider(rule, use))) return { reason: 'permission-required' }
    return limitOffer(current, input, reply)
  }
  return {
    allows,
    terminal,
    attach(root: string, cwd?: string, model?: string, instanceId?: string) {
      if (!cwd) {
        const policies = data.readChecked(APP_FILES.providerPolicy)
        if (!policies.ok || Object.keys(policies.value ?? {}).length) return false
      }
      // Laufende Arbeit darf auch bei defektem Git wieder angebunden werden.
      return permitted(root, { instanceId: instanceId ?? backgroundId, kind: 'terminal', model }, cwd)
    },
    automation,
    turns,
    offer,
    setup: (root: string) => developmentReady() && rules(root).every((rule) => rule.trusted && !rule.readOnly)
  }
}
export type ProviderPolicy = ReturnType<typeof createProviderPolicy>
