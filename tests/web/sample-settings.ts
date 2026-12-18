/**
 * Die Einstellungen des Testfensters (`sample-data.ts`, `native-overview.ts`): die Vorgaben,
 * dazu wie in der E2E-Fixture der gemerkte Bereich „Dateien“. Ohne ihn öffnete die Umgebung
 * im Workspace (app-rahmen/65), und die Tests begännen nicht mehr im Dateibaum.
 */
import { settingDefaults, type SettingValues } from '../../src/shared/settings'

/** Der Ordner der Beispielumgebung Nordlicht. */
export const sampleFolder = '/beispiel/nordlicht'

export const sampleSettings = (): SettingValues => ({
  ...settingDefaults(),
  sidebarTabs: { [sampleFolder]: 'explorer' }
})
