/** Welche Seite `open.view` meint (agenten-zugriff/10); jede Seite der App ist hier entschieden. */
import { describe, expect, it } from 'vitest'
import { STEERED_VIEWS, steerActionSchema } from '@src/shared/agent-api/steering'
import { showsPage, steeredPage } from '@src/renderer/src/agent-access/steering-view'
import { corePlugins } from '@src/shared/plugins'
import { pagesOf } from '@src/shared/plugins/registry'
import type { View } from '@src/renderer/src/frame/view-history'

/** Die Arten des Kerns, ohne die Seiten der Erweiterungen. */
type PluginPage = ReturnType<typeof pagesOf<typeof corePlugins>>[number]
type CoreKind = Exclude<View['kind'], PluginPage | `${string}.${string}`>

describe('die geschlossene Menge des Steuerns', () => {
  it('hat genau diese Aktionen und Ansichten', () => {
    expect(steerActionSchema.options.map((one) => one.entries.kind.literal)).toEqual([
      'view',
      'file',
      'session',
      'ticket',
      'back',
      'highlight'
    ])
    expect(STEERED_VIEWS).toEqual([
      'grid',
      'board',
      'features',
      'workflows',
      'review',
      'worktree',
      'costs',
      'archive',
      'ended',
      'projectMap',
      'imports',
      'page'
    ])
  })

  it('jede Art von Ansicht ist entschieden: per `open.view` zu öffnen oder ausdrücklich nicht', () => {
    // Eine neue Art im Kern lässt den Typecheck hier scheitern, bis sie eingeordnet ist.
    const decided: Record<CoreKind, boolean> = {
      grid: true,
      board: true,
      features: true,
      workflows: true,
      review: true,
      worktree: true,
      costs: true,
      archive: true,
      ended: true,
      projectMap: true,
      imports: true,
      // „Vorab erteilt“ steht in den Einstellungen.
      settings: false,
      // Der Arbeitsstand ist ein Editor mit Entwurf, ohne stabile Angabe für Aufrufer.
      workContext: false,
      starting: false,
      open: false
    }
    const open = Object.entries(decided).flatMap(([kind, may]) => (may ? [kind] : []))
    expect(open.toSorted()).toEqual(STEERED_VIEWS.filter((view) => view !== 'page').toSorted())
  })

  it('kennt jede Seite der Kern-Erweiterungen; eine neue ist erst zu prüfen: Führt sie zu mehr Zugriff?', () => {
    expect(pagesOf(corePlugins).toSorted()).toEqual([
      // Öffnen liest nur Dateien und App-Daten; verbinden und abrufen kann nur ein Klick (azure-devops/05).
      'azureDevOps',
      'decisions',
      'gitControlCenter',
      'githubControlCenter',
      'harnessDetails',
      'inbox',
      'monitor',
      'pullRequests',
      'studio',
      'whiteboards'
    ])
  })

  it('die Einstellungen und Seiten von Nutzer-Erweiterungen öffnet auch `page` nicht', () => {
    expect(steeredPage({ kind: 'view', view: 'page', page: 'settings' })).toBeUndefined()
    expect(steeredPage({ kind: 'view', view: 'page', page: 'firma.seite' })).toBeUndefined()
  })
})

describe('showsPage', () => {
  it('vergleicht das Ziel, nicht den Rückweg', () => {
    expect(showsPage({ kind: 'board', feature: 'a', epic: 'x' } as View, { kind: 'board', feature: 'a' })).toBe(true)
    expect(showsPage({ kind: 'board', feature: 'b' }, { kind: 'board', feature: 'a' })).toBe(false)
    expect(showsPage({ kind: 'features', epic: 'x' }, { kind: 'features' })).toBe(false)
    expect(showsPage({ kind: 'grid' }, { kind: 'grid' })).toBe(true)
  })
})
