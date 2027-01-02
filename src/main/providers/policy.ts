import type { AbsolutePath } from '../../shared/brands'
import { harnessTurn, type BeginTurn, type TurnSource } from '../ports/harness-turn'
import { choiceStop, providerOfInstance } from '../../shared/accounts/instance'
import type { ProjectStop } from '../../shared/cli-calls/types'
import { containsPath, type PathPlatform } from '../../shared/path-containment'
import {
  permitsProvider,
  limitOffer,
  type EnvironmentPolicy,
  type ProviderUse,
  type TurnStop
} from '../../shared/sessions/provider-policy'
import type { OfferRequest, ProviderOffer } from '../../shared/sessions/provider-offer'
import type { LimitReport } from '../../shared/provider-quota'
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
  runtime?: RuntimeObserver,
  choice: ProviderProfile['accountChoice'] = () => undefined,
  begin?: BeginTurn
) {
  /**
   * Warum das Konto in diesem Projekt nicht gilt (mehrere-konten/18, D19, D24), sonst nichts. Es zählt jede Auswahl, in deren Ordner die Umgebung
   * oder der Arbeitsordner liegt: Worktrees können an einem eigenen Ort liegen, darum nennt der Aufrufer beide.
   */
  function accountStop(root: string, instanceId: string, cwd = root): ProjectStop | undefined {
    return choiceStop(choice(cwd === root ? [root] : [root, cwd]), instanceId)
  }
  const rules = (root: string, cwd = root) => localRules(data, platform, root, cwd)
  const ruled = (root: string, use: ProviderUse, cwd = root) =>
    (!enabled || enabled(use)) &&
    rules(root, cwd).every((rule) => permitsProvider(rule, use, providerOfInstance(use.instanceId)))
  /**
   * Im Terminal und Hintergrund heißt `claude` hier der Anbieter, nicht sein erstes Konto: Welches Konto startet, wissen
   * erst Start und Fortsetzen; sie fragen `accountStop` selbst (mehrere-konten/18).
   */
  const namesProvider = ({ instanceId, kind }: ProviderUse) => kind === 'terminal' && instanceId === backgroundId
  const permitted = (root: string, use: ProviderUse, cwd = root) =>
    ruled(root, use, cwd) && (!!use.existing || namesProvider(use) || !accountStop(root, use.instanceId, cwd))
  const allows = (root: string, use: ProviderUse, cwd = root) => developmentReady() && permitted(root, use, cwd)
  const terminal = (root: string, cwd = root, model?: string, instanceId = backgroundId) =>
    allows(root, { instanceId, kind: 'terminal', model }, cwd)
  const automation = (root: string, cwd = root, model?: string, instanceId = backgroundId) =>
    allows(
      root,
      {
        instanceId,
        kind: providerOfInstance(instanceId) === backgroundId ? 'terminal' : 'turn',
        autonomous: true,
        model
      },
      cwd
    )
  function turns(
    provider: AgentTurns,
    instanceId = backgroundId,
    source: TurnSource = 'inbox',
    environment?: AbsolutePath
  ): AgentTurns {
    return {
      async *startTurn(input, signal, mayStart) {
        if (!allows(input.cwd, { instanceId, kind: 'turn', model: input.model, autonomous: true })) {
          yield { kind: 'failure', reason: 'permission-required' }
          return
        }
        let finish: ReturnType<RuntimeObserver> | undefined
        let complete = false
        let limit: LimitReport | undefined
        try {
          for await (const event of harnessTurn(
            provider,
            input,
            signal,
            begin && { begin, provider: instanceId, source, environment },
            mayStart
          )) {
            if (event.kind === 'started') finish ??= runtime?.(input.runId, input.cwd, instanceId)
            if (event.kind === 'result' || event.kind === 'failure') {
              complete = true
              limit = event.limit
            }
            yield event
          }
        } finally {
          finish?.(complete ? 'ended' : 'unknown', limit)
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
    const off = namesProvider(use) ? undefined : accountStop(root, use.instanceId)
    if (off) return { reason: off }
    if (!allows(root, use)) return { reason: 'permission-required' }
    const reply = await probe()
    const current = rules(root)
    if (
      !current.every((rule) => permitsProvider(rule, use, providerOfInstance(use.instanceId))) ||
      !permitted(root, use)
    )
      return { reason: 'permission-required' }
    return limitOffer(current, input, reply)
  }
  /**
   * Warum ein Turn ohne Nutzer in diesem Konto nicht beginnen darf, zuerst, was der Nutzer selbst ändern kann; nichts, wenn
   * `allows` ihn erlaubt.
   */
  function turnStop(root: string, instanceId: string, cwd = root): TurnStop | undefined {
    const use: ProviderUse = { instanceId, kind: 'turn', autonomous: true }
    if (!developmentReady()) return 'git-unusable'
    if (enabled && !enabled(use)) return 'provider-off'
    return accountStop(root, instanceId, cwd) ?? (allows(root, use, cwd) ? undefined : 'not-permitted')
  }
  return {
    accountStop,
    turnStop,
    allows,
    terminal,
    attach(root: string, cwd?: string, model?: string, instanceId?: string) {
      if (!cwd) {
        const policies = data()
        if (!policies || policies.length) return false
      }
      // Laufende Arbeit darf auch bei defektem Git wieder angebunden werden, auch in einem ausgeschalteten Konto (D20).
      return ruled(root, { instanceId: instanceId ?? backgroundId, kind: 'terminal', model }, cwd)
    },
    automation,
    turns,
    offer,
    setup: (root: string) => developmentReady() && rules(root).every((rule) => rule.trusted && !rule.readOnly)
  }
}
export type ProviderPolicy = ReturnType<typeof createProviderPolicy>
