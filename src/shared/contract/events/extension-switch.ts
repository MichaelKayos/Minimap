/**
 * Ereignisse des Schalters der Erweiterungen (erweiterungen/20, Q29): Ursprung ist
 * `main/ipc/plugins/extension-switch-events.ts`, gespeist vom Schalter der Liste (`pluginSwitches`), von der
 * Aufsicht des Erweiterungs-Hosts, wenn sie eine Instanz nach Fehlschlägen abschaltet, und vom Werkzeug
 * `reload_extension` (erweiterungen/13, `extension.reloaded`, architecture/135).
 */
import * as v from 'valibot'
import { CLI_NAME } from '../../plugins/define'
import { FAILURE_REASONS } from '../../plugins/failure'
import { coreEvent, environment, inGroup } from './define'

/** Die ID einer Erweiterung, wie im Manifest und in `pluginSwitches`. */
export const extensionId = v.pipe(v.string(), v.maxLength(64), v.regex(CLI_NAME), v.brand('ExtensionId'))

/** Kern-Erweiterung oder eine von Nutzern (Nutzerdaten oder `.minimap/extensions/` eines Ordners). */
const kind = v.picklist(['core', 'user'])

/** Warum sie aus ist: der Schalter der Liste oder ein Grund der Aufsicht (`FAILURE_REASONS`). */
export const OFF_REASONS = ['switched-off', ...FAILURE_REASONS] as const

export const extensionSwitchEvents = inGroup('app', [
  coreEvent(
    'extension.enabled',
    'An extension was switched on in the list of extensions.',
    {
      extension: extensionId,
      kind
    },
    { extension: 'canvas', kind: 'core' }
  ),
  coreEvent(
    'extension.disabled',
    'An extension is off: switched off in the list, or disabled after failures.',
    {
      extension: extensionId,
      kind,
      reason: v.picklist(OFF_REASONS),
      /** Nur eine Instanz aus dem Ordner dieser Umgebung; ohne gilt es für die Erweiterung überall. */
      environment: v.optional(environment)
    },
    { extension: 'word-count', kind: 'user', reason: 'crashed', environment: '/projects/demo' }
  ),
  coreEvent(
    'extension.reloaded',
    'An agent reloaded an extension from the development folder.',
    { extension: extensionId, kind },
    { extension: 'word-count', kind: 'user' }
  )
])
