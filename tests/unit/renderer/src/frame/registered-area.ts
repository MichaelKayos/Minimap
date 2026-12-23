import { isSimplePage } from '@src/renderer/src/frame/pages'
import { ribbonAreas } from '@src/shared/ribbon-areas'

/** Eine Integration prüft den echten Eintrag. Fehlt er in der App, schlägt der Test ausdrücklich fehl. */
export function registeredArea(name: string) {
  const area = ribbonAreas.find(({ id }) => id === name)
  if (!area) throw new Error('Nicht registrierter Ribbon-Bereich ' + name)
  return area
}

export function registeredPage(name: string) {
  if (!isSimplePage(name)) throw new Error('Nicht registrierte Seite ' + name)
  return name
}
