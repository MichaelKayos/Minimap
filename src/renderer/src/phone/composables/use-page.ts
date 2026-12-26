/** Was die Handyseite einmal für alle Ansichten bereitstellt: Vorgaben, Anhänge und zuletzt Gelesenes. */
import { provideImages } from './use-images'
import { provideSeen } from './use-seen'
import { provideStartDefaults } from './use-start-defaults'

export function providePage() {
  const defaults = provideStartDefaults()
  const images = provideImages()
  const seen = provideSeen()
  return {
    defaults,
    /** Die Anhänge eines Eingabefelds, ohne Angabe alles. */
    forget(place?: string): void {
      images.forget(place)
      if (place === undefined) seen.forget()
    }
  }
}
