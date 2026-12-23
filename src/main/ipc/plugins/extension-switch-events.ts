/**
 * Erweiterung an oder aus als Ereignis (erweiterungen/20, Q29, ADR 0027), an einer Stelle für beide Quellen:
 *
 * - der Schalter der Liste: Jedes Setzen von `pluginSwitches` vergleicht die Abgeschalteten (`switchedOff`) mit dem
 *   Stand davor. Eine ID, die hinzukam, meldet `extension.disabled` mit `switched-off`, eine, die wegfiel, `extension.enabled`. Der Stand beim
 *   Start meldet nichts; er gilt für alle Instanzen, darum ohne `environment`.
 * - die Aufsicht des Erweiterungs-Hosts, wenn sie eine Instanz nach Fehlschlägen abschaltet (`failed`, Grund aus
 *   `FAILURE_REASONS`), mit der Umgebung, aus deren Ordner die Instanz stammt; aus den Nutzerdaten ohne.
 * - das Werkzeug `reload_extension` (erweiterungen/13): `extension.reloaded` (architecture/135; vorher ein Kanal
 *   nur für Fenster). Jedes Fenster liest die Liste neu und lädt das Bündel beim nächsten Gebrauch frisch.
 *
 * Eine ID, die keine Erweiterung sein kann (nicht wie ein Name der CLI), meldet nichts.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import { extensionId, type OFF_REASONS } from '../../../shared/contract/events/extension-switch'
import { idOfInstance } from '../../../shared/extension-api/discover'
import { corePlugins } from '../../../shared/plugins'
import type { FailureReason } from '../../../shared/plugins/failure'
import { switchedOff } from '../../../shared/plugins/order'
import type { EventSink } from '../../ports/event-sink'
import type { Settings } from '../../settings'

type ExtensionId = v.InferOutput<typeof extensionId>
type OffReason = (typeof OFF_REASONS)[number]

/** Die ID als Marke; `undefined`, wenn sie keine Erweiterung sein kann. */
const asExtensionId = (id: string): ExtensionId | undefined => {
  const parsed = v.safeParse(extensionId, id)
  return parsed.success ? parsed.output : undefined
}

interface SwitchEventParts {
  events: Pick<EventSink, 'publish'>
  settings: Pick<Settings, 'get' | 'onSet'>
  /** Ist `id` eine Kern-Erweiterung? */
  isCore(id: string): boolean
  /** Die Umgebung, aus deren Ordner die Instanz `key` (`<id>.<scope>`) stammt; aus den Nutzerdaten keine. */
  environmentOf(key: string): AbsolutePath | undefined
}

export function createExtensionSwitchEvents({ events, settings, isCore, environmentOf }: SwitchEventParts) {
  const kindOf = (id: string) => (isCore(id) ? 'core' : 'user')
  /** Die eine Stelle, an der `extension.disabled` entsteht. */
  const disabled = (id: ExtensionId, reason: OffReason, environment?: AbsolutePath): void =>
    events.publish('extension.disabled', {
      extension: id,
      kind: kindOf(id),
      reason,
      ...(environment && { environment })
    })
  const offNow = () =>
    // Feste Kern-Erweiterungen (architecture/130) nimmt `switchedOff` heraus: Ihr gespeichertes „aus“ meldet nichts.
    new Set(switchedOff(corePlugins, settings.get('pluginSwitches')).flatMap((id) => asExtensionId(id) ?? []))
  let off = offNow()

  function compare(): void {
    const now = offNow()
    for (const id of now) {
      if (!off.has(id)) disabled(id, 'switched-off')
    }
    for (const id of off) if (!now.has(id)) events.publish('extension.enabled', { extension: id, kind: kindOf(id) })
    off = now
  }

  const unsubscribe = settings.onSet((key) => {
    if (key === 'pluginSwitches') compare()
  })

  return {
    /** Die Aufsicht hat die Instanz `key` mit Grund abgeschaltet. */
    failed(key: string, reason: FailureReason): void {
      const id = asExtensionId(idOfInstance(key))
      if (!id) return
      disabled(id, reason, environmentOf(key))
    },
    /** Ein Agent hat die Erweiterung `id` aus dem Entwicklungsordner neu geladen. */
    reloaded(id: string): void {
      const extension = asExtensionId(id)
      if (extension) events.publish('extension.reloaded', { extension, kind: kindOf(extension) })
    },
    dispose(): void {
      unsubscribe()
    }
  }
}
