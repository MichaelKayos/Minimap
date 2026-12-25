/**
 * Zustände des Clickdummys app-rahmen/tabs. Jeder Zustand legt einen Satz Tabs an; der vordere wird im echten Fenster
 * gezeigt. Die Anordnungen bestehen aus den Beispiel-Sessions (`tests/web/sample-data.ts`) und `docs/spec.md`.
 */
import type { EdgeCase } from '@clickdummy/kit'
import { single, split, type Content, type Layout } from '@src/renderer/src/frame/layout'
import type { View } from '@src/renderer/src/frame/view-history'
import { sid } from '@tests/fakes/session-id'
import type { Tabs } from './tabs'

const session = (id: string): Content => ({ kind: 'session', id: sid(id), reading: false })
const file = (path: string): Content => ({ kind: 'file', path })

const open = (layout: Layout): View => ({ kind: 'open', layout })

/** Drei Felder: zwei laufende Sessions und die Spezifikation. */
const umsetzung = (): View =>
  open(split(split(single('p901', session('sitzung-2')), 'p901', 'right', 'p902', session('sitzung-5')), 'p902', 'bottom', 'p903', file('docs/spec.md')))

/** Zwei Felder, eine Session braucht dich. */
const review = (): View => open(split(single('p911', session('sitzung-1')), 'p911', 'right', 'p912', session('sitzung-6')))

const grundstand = (): Tabs => ({
  list: [
    { id: 1, kind: 'workspace', name: 'Umsetzung Anmeldung', saved: true, view: umsetzung() },
    { id: 2, kind: 'workspace', name: 'Review PR 42', saved: true, view: review() },
    { id: 3, kind: 'loose', view: { kind: 'features' } }
  ],
  active: 1,
  next: 4
})

/** Feste Seiten, jede nur einmal (Entscheidung 15). */
const pages: View[] = [{ kind: 'grid' }, { kind: 'settings' }, { kind: 'archive' }, { kind: 'ended' }, { kind: 'costs' }]

/** Zwanzig Tabs für den Überlauf: Workspaces und feste Seiten gemischt. */
function viele(): Tabs {
  const base = grundstand()
  const list = [...base.list]
  for (let i = 0; i < 17; i++) {
    const id = 4 + i
    list.push(
      i % 3 === 0
        ? { id, kind: 'kept', view: pages[i / 3]! }
        : { id, kind: 'workspace', name: `Ticket ${String(40 + i).padStart(2, '0')} · Formular`, saved: true, view: open(single(`p${930 + i}`, session(i % 2 ? 'sitzung-3' : 'sitzung-6'))) }
    )
  }
  return { list, active: 2, next: 30 }
}

interface Scenario {
  tabs: () => Tabs
  /** Öffnet nach dem Aufbau die Liste „Alle Tabs“. */
  allTabs?: boolean
}

const scenarios: Record<string, Scenario> = {
  workspace: { tabs: grundstand },
  'loser-tab': { tabs: () => ({ ...grundstand(), active: 3 }) },
  'ein-tab': { tabs: () => ({ list: [{ id: 1, kind: 'workspace', number: 1, view: umsetzung() }], active: 1, next: 2 }) },
  ueberlauf: { tabs: viele },
  'alle-tabs': { tabs: viele, allTabs: true }
}

export const scenarioOf = (name: string): Scenario => scenarios[name] ?? scenarios['workspace']!

export const states: Record<string, string> = {
  workspace: 'Zwei Workspace-Tabs und ein loser Tab',
  'loser-tab': 'Loser Tab vorn (Feature Backlog)',
  'ein-tab': 'Ein unbenannter Workspace-Tab',
  ueberlauf: 'Zwanzig Tabs: Überlauf',
  'alle-tabs': 'Zwanzig Tabs: Liste „Alle Tabs“'
}

export const edgeCases: Record<string, EdgeCase> = {}

export const hint =
  'Klick auf einen Tab zeigt ihn. Ribbon, Seitenleiste, Kacheln und Explorer öffnen im losen Tab (kursiv); ' +
  'Mittelklick oder Strg-Klick auf einen Tab im Ribbon gibt es im Browser nicht. Doppelklick behält den losen Tab, ' +
  'Rechtsklick öffnet das Menü. Im Browser gehören Strg+Tab, Strg+W und Strg+Ziffer dem Browser: Der Clickdummy ' +
  'nimmt dafür Alt+PageDown/PageUp, Alt+W, Alt+1 bis Alt+9 und Alt+T.'
