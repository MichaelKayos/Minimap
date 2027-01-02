/** Ereignis der App selbst (remote-control/142): Ursprung ist der Vergleich beim Start in `main/app/app-stand.ts`. */
import * as v from 'valibot'
import { coreEvent, inGroup } from './define'

/** Die Version, beim Entwickeln dahinter der Commit wie eine Build-Angabe in SemVer: `1.4.0+8e2b4d6f…`. */
export const appStand = v.pipe(
  v.string(),
  v.regex(/^[0-9A-Za-z.-]+(?:\+[0-9a-f]{40}(?:[0-9a-f]{24})?)?$/),
  v.brand('AppStand')
)
export type AppStand = v.InferOutput<typeof appStand>

export const appEvents = inGroup('app', [
  coreEvent(
    'app.updated',
    'Minimap started with a different version or commit than the last time.',
    { from: appStand, to: appStand },
    { from: '1.4.0', to: '1.5.0' }
  )
])
