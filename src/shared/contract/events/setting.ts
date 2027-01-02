/**
 * Ereignis der Einstellungsschicht (app-rahmen/118): Ursprung ist `main/settings/layer.ts`, für jede Tür derselbe. Es
 * nennt nur den Schlüssel, nie den Wert; `environment` nur bei einer Einstellung mit Geltung `folder`. Nicht für Aufrufer
 * des Katalogs freigegeben (`forCallers`): Welche Einstellungen sie sehen, entscheiden die Operationen `settings.*`.
 */
import * as v from 'valibot'
import { settingKeySchema } from '../../setting-definitions/key'
import { coreEvent, environment, inGroup } from './define'

export const settingEvents = inGroup('app', [
  coreEvent(
    'setting.changed',
    'A setting has a new value; with an environment, only for that folder.',
    { key: settingKeySchema, environment: v.optional(environment) },
    { key: 'core.exampleSetting', environment: '/projects/demo' }
  )
])
