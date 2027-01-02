/**
 * Ereignisse der Dateien (erweiterungen/14, 20): Ursprung ist der Wächter je offener Umgebung
 * (`main/environment/environment-watch.ts`), gebündelt wie beim Explorer: höchstens eines je Ordner und gesammelter
 * Änderung (Q34). `folder` ist der Ordner, in dem sich etwas änderte; `''` heißt nach einem Überlauf oder Rescan:
 * Es kann sich überall etwas geändert haben, alles neu lesen.
 */
import { entry } from '../values'
import { coreEvent, environment, forCallers, inGroup } from './define'

export const fileEvents = inGroup(
  'code',
  forCallers([
    coreEvent(
      'files.changed',
      'Content changed in a folder of an open environment; an empty folder means: read everything again.',
      { environment, folder: entry },
      { environment: '/projects/demo', folder: 'src/components' }
    )
  ])
)
