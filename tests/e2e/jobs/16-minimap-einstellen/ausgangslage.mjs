// Ausgangslage für Job 16 „Minimap einstellen“ (job.md): Nordlicht, nichts dazu. `afterEach` stellt zurück,
// was die Journeys einstellen: Automatisch speichern, den gemerkten Bereich der Seitenleiste, Reihenfolge und
// Auswahl der Bereiche im Ribbon und die Vorgabe des Anbieters, jeweils auf den Stand aus der Quelle (`seedFixtures`, `settingDefaults`).
import { byRole, inPage, page, test } from '../../support/harness.mjs'
import { project } from '../../support/shared.mjs'
import { setSettings, writeSettingsFile } from '../../support/start-state.mjs'

/** Was `seedFixtures` in `settings.json` vorgibt und die Journeys ändern; Automatisch speichern ist aus. */
const seededSettings = {
  autoSave: false,
  sidebarTabs: { [project]: 'explorer' },
  ribbonOrder: [],
  ribbonHidden: []
}

/** Die Vorgabe der Testumgebung: Claude Code im Terminal für alle Ordner. */
const seededPrimary = { instanceId: 'claude', kind: 'terminal' }

/** Der Knopf „Einstellungen“ unten im Ribbon; „Einstellungen“ heißt auch das Zahnrad über dem Raster. */
export const settingsButton = () => byRole('button', 'Einstellungen', byRole('navigation', 'Bereiche'))
/** Die Überschrift der Seite; die Seitenleiste trägt dieselbe als `h2`. */
export const pageHeading = () => page().getByRole('heading', { name: 'Einstellungen', level: 1, exact: true })
/** Eine Gruppe der Seite, an ihrer Überschrift erkannt. */
export const group = (name) => byRole('region', name)
/** Ein Eintrag der Gliederung in der Seitenleiste. */
export const outlineEntry = (name) => byRole('listitem', name, byRole('list', 'Einstellungen'))

/**
 * Ein Auswahlfeld, dessen Beschriftung mit `caption` beginnt: Das Feld steht in seinem `label`, darum
 * hängt an seinem Namen der gewählte Eintrag.
 */
export const selectNamed = (caption, within) =>
  (within ?? page()).getByRole('combobox', { name: new RegExp(`^${caption}`) }).first()

/** Hängt die Hooks des Jobs an den umgebenden `describe`. */
export function useStartState() {
  test.afterEach(async () => {
    await setSettings(seededSettings).catch((error) =>
      console.warn(`Einstellungen nicht über die App zurückgesetzt: ${error?.message ?? error}`)
    )
    await writeSettingsFile(seededSettings)
    await resetPrimary()
  })
}

/** Stellt die Vorgabe des Anbieters über die App zurück; die übrigen Werte bleiben, wie sie sind. */
function resetPrimary() {
  return inPage(async (primary) => {
    const api = window.minimap.providers
    const { value } = await api.preferences()
    if (!value) return
    const { file: _file, last: _last, ...expected } = value
    if (expected.primary.instanceId === primary.instanceId && expected.primary.kind === primary.kind) return
    const result = await api.savePreferences({ ...expected, primary, expected, confirm: true })
    if ('reason' in result) throw new Error(`Vorgabe nicht zurückgesetzt: ${result.reason}`)
  }, seededPrimary)
}
