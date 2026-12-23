import type { DevTargetProblem } from '../../studio/dev-browser'
import type { DevAdoptReason } from '../../studio/dev-feedback'

/** Der Dev-Browser aus der Session (agent-driven-interactions/61). */
export const studioDev = {
  open: 'Dev-Browser öffnen',
  failed: 'Dev-Browser nicht geöffnet',
  reasons: {
    'no-prototype': 'kein Prototyp der Session',
    'ambiguous-prototype': 'mehrere Prototypen, im Studio wählen',
    'foreign-session': 'Prototyp einer anderen Session',
    'no-environment': 'keine Umgebung offen'
  } satisfies Record<DevTargetProblem, string>,
  /** Neue Fassungen im Prüftab (agent-driven-interactions/63). */
  candidate: (version: number) => `Fassung ${version} im Prüftab`,
  adopt: 'Übernehmen',
  confirm: (version: number) => `Fassung ${version} übernehmen?`,
  cancel: 'Abbrechen',
  adoptReasons: {
    changed: 'Fassung inzwischen geändert',
    unknown: 'keine geprüfte Fassung'
  } satisfies Record<DevAdoptReason, string>
}
