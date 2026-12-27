// Wege zu den Personas im Studio, für die Persona-Journeys von Job 17 (job.md).
import { byRole } from '../../support/harness.mjs'
import { sidebarTab } from '../../support/shared.mjs'

/** Der Bereich „Research-Pool“ im Studio; er zeigt Notizen oder Personas. */
export const research = () => byRole('region', 'Research-Pool')

/** Ein Eintrag der Personaliste: Name, Rolle und Kennung, der Name zuerst. */
export const personaRow = (name) => byRole('button', new RegExp(`^${name}\\b`), research())

/** Studio in der Seitenleiste, „Research“, dann „Personas“. */
export async function openPersonas() {
  await sidebarTab('studio').click()
  await byRole('button', 'Research').click()
  await byRole('button', 'Personas', research()).click()
}
