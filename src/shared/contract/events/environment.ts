/** Ereignisse der Umgebungen (erweiterungen/14): Ursprung ist das Fenster der Umgebung (`main/windows/windows.ts`). */
import { coreEvent, environment } from './define'

export const environmentEvents = [
  coreEvent(
    'environment.opened',
    'A window now shows this environment.',
    { environment },
    { environment: '/projects/demo' }
  ),
  coreEvent(
    'environment.closed',
    'The window of the environment is closed.',
    { environment },
    { environment: '/projects/demo' }
  )
] as const
