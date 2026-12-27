import { contract } from '../../src/shared/contract'
import type { FakeTransport } from '../support/fake-transport'
import * as v from 'valibot'
import { preferences, targets, sameTarget, type ProviderPreferences } from '../../src/shared/provider-settings'
import { models, efforts } from '../../src/shared/new-session'
/** Wie im echten Profil überlebt nur die ausdrücklich gespeicherte Wahl das Neuladen. */
export function sampleProviders({ answer }: FakeTransport, folder: string) {
  const { providers, shell, cliCalls } = contract
  const key = 'sample-provider-preferences'
  const read = v.safeParse(preferences, JSON.parse(globalThis.sessionStorage?.getItem(key) ?? 'null'))
  let value: ProviderPreferences = read.success
    ? read.output
    : {
        primary: targets.background,
        remember: false,
        folder: null,
        policy: null,
        last: null,
        file: null,
        disabled: []
      }
  function save(next: ProviderPreferences) {
    value = next
    globalThis.sessionStorage?.setItem(key, JSON.stringify(value))
    return { value }
  }
  answer(providers.targets, () => Object.values(targets))
  answer(providers.preferences, () => ({ value }))
  answer(providers.savePreferences, ({ confirm: _confirm, expected: _expected, ...input }) =>
    save({ ...value, ...input })
  )
  answer(providers.remember, (target) => save({ ...value, last: value.remember ? target : null }))
  answer(providers.executable, () => ({ value: 'C:/Programme/Codex/codex.exe' }))
  answer(cliCalls.program, ({ provider }) =>
    provider === 'codex'
      ? { file: 'C:/Programme/Codex/codex.exe', chosen: false }
      : { reason: 'program-missing', chosen: false }
  )
  answer(providers.offer, ({ instanceId, kind }) => {
    const target = { instanceId, kind }
    const options = sameTarget(target, targets.background)
      ? models.map((id) => ({ id, efforts: [...efforts], defaultEffort: null }))
      : sameTarget(target, targets.gemini)
        ? [{ id: 'gemini-demo', efforts: [...efforts], defaultEffort: null }]
        : []
    return {
      value: {
        target,
        state: 'ready',
        actions: ['start'],
        options: {
          models:
            kind === 'native'
              ? [
                  {
                    id: sameTarget(target, targets.claudeChat) ? 'claude-demo' : 'demo',
                    efforts: [],
                    defaultEffort: null
                  }
                ]
              : options,
          profiles: kind === 'native' ? ['read-only'] : []
        }
      }
    }
  })
  answer(shell.startAgent, ({ instanceId }) => ({ value: { shellId: 'agent-demo', agent: instanceId, folder } }))
}
