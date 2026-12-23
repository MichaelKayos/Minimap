import * as v from 'valibot'
import { pluginSourceSchema, type ObserveActivity, type TrackActivity } from '../../../shared/registration'
import type { Scope } from '../../lifecycle'

/** Eine vorzeitig beendete Registrierung bleibt nicht bis zum Plugin-Abbau im Scope. */
export function scopedActivity(owner: string, scope: Scope, track?: TrackActivity): ObserveActivity {
  return (environment, source) => {
    if (!track || !scope.alive) return
    const read = v.safeParse(pluginSourceSchema, { ...source, owner })
    if (!read.success) return
    const row = track(environment, read.output)
    const activity = {
      notify: row.notify,
      dispose() {
        scope.disown(activity)
        row.dispose()
      }
    }
    return scope.own(activity)
  }
}
