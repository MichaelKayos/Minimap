/**
 * Was ein Renderer-Bündel zu `contributes.paneKinds` bringen muss (erweiterungen/24, Kriterium 4): je Art eine
 * Komponente und einen `notice` aus `messages.en`; sonst nennt `missingPaneKinds` die Art.
 */
import { describe, expect, it } from 'vitest'
import { bundledPaneKind, isPaneViewMode, missingPaneKinds } from '@src/shared/extension-api/pane-kinds'

const manifest = {
  contributes: {
    commands: {},
    pages: {},
    ribbonAreas: {},
    paneKinds: { zaehlung: { files: ['.count'] }, liste: { files: ['.lst'] } }
  },
  messages: { en: { unreadable: 'Cannot show it' } }
}
const view = { component: { render: () => null }, notice: 'unreadable' }

describe('missingPaneKinds (erweiterungen/24)', () => {
  it('ein vollständiges Modul bringt alles', () => {
    expect(missingPaneKinds(manifest, { paneKinds: { zaehlung: view, liste: view } })).toEqual([])
  })

  it('ohne Ansicht, ohne Komponente oder mit unbekanntem notice: die Art', () => {
    expect(missingPaneKinds(manifest, {})).toEqual(['zaehlung', 'liste'])
    expect(missingPaneKinds(manifest, { paneKinds: { zaehlung: { notice: 'unreadable' }, liste: view } })).toEqual([
      'zaehlung'
    ])
    expect(missingPaneKinds(manifest, { paneKinds: { zaehlung: view, liste: { ...view, notice: 'fehlt' } } })).toEqual([
      'liste'
    ])
  })

  it('ohne Inhaltsart im Manifest braucht das Bündel keine', () => {
    expect(missingPaneKinds({ ...manifest, contributes: { ...manifest.contributes, paneKinds: {} } }, {})).toEqual([])
  })
})

describe('Fremde Werte der Ansicht (erweiterungen/24)', () => {
  it('bundledPaneKind nimmt nur die Form an, isPaneViewMode nur bekannte Stände', () => {
    expect(bundledPaneKind(view)).toBe(view)
    expect(bundledPaneKind({ component: 42, notice: 'x' })).toBeUndefined()
    expect(isPaneViewMode('readOnly')).toBe(true)
    expect(isPaneViewMode('kaputt')).toBe(false)
  })
})
