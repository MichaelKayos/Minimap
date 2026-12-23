import { containsPath, type PathPlatform } from '../../shared/path-containment'
import {
  permitsProvider,
  limitOffer,
  type EnvironmentPolicy,
  type ProviderUse
} from '../../shared/sessions/provider-policy'
import type { OfferRequest, ProviderOffer } from '../../shared/sessions/provider-offer'
import type { AgentTurns } from '../ports/agent-provider'
import type { RuntimeObserver } from '../ports/runtime-observer'
import type { ProviderProfile } from '../ports/provider-profile'

const denied: EnvironmentPolicy = { trusted: false }

// Nur der Nutzerdatenordner der App darf Vertrauen erteilen. Eine unlesbare
// Regel sperrt den Start, ohne das Öffnen des Projekts oder den Verlauf zu sperren.
function localRules(data: ProviderProfile['rules'], platform: PathPlatform, root: string, cwd: string) {
  const read = data()
  if (!read) return [denied]
  const rules: EnvironmentPolicy[] = []
  for (const [folder, rule] of read) {
    if (!containsPath(folder, folder, platform)) return [denied]
    if (!containsPath(folder, root, platform) && !containsPath(folder, cwd, platform)) continue
    rules.push(rule ?? denied)
  }
  return rules
}

export function createProviderPolicy(
  data: ProviderProfile['rules'],
  platform: PathPlatform,
  backgroundId: string,
  enabled?: (use: ProviderUse) => boolean,
  developmentReady: () => boolean = () => true,
  runtime?: RuntimeObserver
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
        let finish: ReturnType<RuntimeObserver> | undefined
        let complete = false
        try {
          for await (const event of provider.startTurn(input, signal)) {
            if (event.kind === 'started') finish ??= runtime?.(input.runId, input.cwd, instanceId)
            if (event.kind === 'result' || event.kind === 'failure') complete = true
            yield event
          }
        } finally {
          finish?.(complete ? 'ended' : 'unknown')
        }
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
        const policies = data()
        if (!policies || policies.length) return false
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
