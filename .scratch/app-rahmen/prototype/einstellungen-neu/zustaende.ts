/**
 * Zustände, Randfälle und Lastdaten des Clickdummys app-rahmen/83. Jeder Zustand zeigt einen Abschnitt der neuen Seite
 * Einstellungen; einige setzen dazu den Filter, klappen die Seitenleiste ein oder schalten einen Anbieter ab.
 */
import type { ClickdummyData, EdgeCase } from '@clickdummy/kit'
import { DEFAULT_AUTOPILOT } from '@src/shared/autopilot/config'
import { contract } from '@src/shared/contract'
import { sampleFolder, sampleSettings } from '@tests/web/sample-settings'
import type { SectionId } from './abschnitte'

interface Target {
  section: SectionId
  setting?: string
  query?: string
  collapsed?: boolean
  disable?: boolean
  grid?: boolean
}

const targets: Record<string, Target> = {
  allgemein: { section: 'general' },
  dokumente: { section: 'documents' },
  anbieter: { section: 'providers' },
  abschalten: { section: 'providers', disable: true },
  verbindungen: { section: 'connections' },
  'inbox-nachrichten': { section: 'inbox-messages' },
  'inbox-ausfuehrung': { section: 'inbox-limits' },
  'inbox-kommunikation': { section: 'inbox-rights' },
  'inbox-verbindungen': { section: 'inbox-mcp' },
  autopilot: { section: 'autopilot' },
  workflow: { section: 'workflow' },
  vorlagen: { section: 'workflow-templates' },
  erweiterungen: { section: 'extensions' },
  filter: { section: 'general', query: 'anbieter' },
  'keine-treffer': { section: 'general', query: 'zzz' },
  eingeklappt: { section: 'inbox-limits', collapsed: true },
  raster: { section: 'general', grid: true }
}

export const stateOf = (name: string): Target => targets[name] ?? { section: 'general' }

export const states: Record<string, string> = {
  allgemein: 'Allgemein',
  dokumente: 'Dokumente',
  anbieter: 'Anbieter › Vorgaben',
  abschalten: 'Anbieter abschalten: Rückfrage in der Zeile',
  verbindungen: 'Anbieter › Verbindungen und Diagnose',
  'inbox-nachrichten': 'Inbox › Nachrichten',
  'inbox-ausfuehrung': 'Inbox › Ausführung',
  'inbox-kommunikation': 'Inbox › Kommunikation',
  'inbox-verbindungen': 'Inbox › Verbindungen und Diagnose',
  autopilot: 'Autopilot',
  workflow: 'Workflow › Board',
  vorlagen: 'Workflow › Vorlagen',
  erweiterungen: 'Erweiterungen',
  filter: 'Filter „anbieter“',
  'keine-treffer': 'Filter ohne Treffer („zzz“)',
  eingeklappt: 'Seitenleiste eingeklappt: Auswahlfeld',
  raster: 'Fenster ohne Einstellungen (Strg/Cmd+, öffnet sie)'
}

const grants = (count: number): Record<string, 'allow' | 'block'> =>
  Object.fromEntries(
    Array.from({ length: count }, (_, index) => [
      `bilder-${index + 1}.beispiel.org`,
      index % 3 === 2 ? 'block' : 'allow'
    ])
  )

const withGrants =
  (count: number): ClickdummyData =>
  ({ answer }) => {
    answer(contract.settings.all, () => ({
      ...sampleSettings(),
      markdownImageAccess: { [sampleFolder]: grants(count) }
    }))
    answer(contract.autopilot.config, () => DEFAULT_AUTOPILOT)
    // Die ausgeblendete echte Seite liest den Entwicklungsmodus der Erweiterungen; ohne Antwort bricht ihr Zeichnen ab
    // und hält die Aktualisierung der ganzen Seite an.
    answer(contract.extensionDevelopment.state, () => ({ on: false, here: false }))
  }

/** Drei Freigaben externer Bilder im Beispielordner. */
export const data = withGrants(3)

/** Last: vierzehn Freigaben, die Liste im Abschnitt Dokumente wird lang. */
export const loadData = withGrants(14)

export const edgeCases: Record<string, EdgeCase> = {
  'ohne-tray': {
    label: 'Desktop ohne Tray (Linux)',
    data: ({ answer }) => answer(contract.app.trayAvailable, () => false)
  }
}

export const hint =
  'Die Gliederung links wählt den Abschnitt, das Feld darüber filtert. Strg+, (macOS Cmd+,) öffnet die Seite von ' +
  'überall. Alles speichert sofort; das Protokoll unten zeigt jeden Schreibzugriff. Schaltet man einen Anbieter ab, ' +
  'fragt die Seite in der Zeile.'
