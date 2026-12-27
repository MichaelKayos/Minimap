import { writeFile } from 'node:fs/promises'
import { byRole, page, expect, inPage, keys, Key, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { useStartState, ticket } from './ausgangslage.mjs'
import { showFeatures } from '../../support/shared.mjs'

nordlicht(({ openProject }) => {
  useStartState()
  test('öffnet eine lokale Prüfseite im isolierten Tab und verweigert ohne Freigabe den Vergleich', async () => {
    await writeFile(ticket('dialog.html'), '<!doctype html><meta charset="utf-8"><button>Speichern</button>')
    await writeFile(
      ticket('04-dialog.md'),
      '---\nstage: verify\n---\n# 04: Dialogvergleich\n\n**Status:** ready-for-agent\n\n- [x] Dialog\n  - Prüfung: standard · Dialog öffnen · studio\n'
    )
    await openProject()
    const tabId = 'review-studio-local'
    try {
      const opened = await inPage(
        (id) =>
          window.minimap.browser.openTab({
            tabId: id,
            check: true,
            source: { kind: 'file', path: '.scratch/alpha/issues/dialog.html' }
          }),
        tabId
      )
      expect(opened).toHaveProperty('documentEpoch')
      await inPage(
        (id) =>
          window.minimap.browser.reportBounds({
            tabId: id,
            generation: 1,
            rect: { x: 10, y: 110, width: 500, height: 400 }
          }),
        tabId
      )
      // Nach dem Platzieren kann die erste Aufnahme noch vor dem ersten Bild liegen.
      const shot = () =>
        inPage(async (id) => {
          const view = await window.minimap.browser.freeze({ tabId: id })
          if ('reason' in view) return view.reason
          window.minimap.browser.thaw({ tabId: id })
          return view.jpeg.length > 0
        }, tabId)
      await expect.poll(shot).toBe(true)
      await inPage((id) => window.minimap.browser.reportBounds({ tabId: id, generation: 2, shown: false }), tabId)
      await showFeatures()
      await byRole('button', /Dialogvergleich/, page().getByRole('main')).click()
      await byRole('button', 'Entwurf vergleichen').evaluate((el) => el.focus())
      await keys(Key.Enter)
      await expect(page().getByRole('main')).toContainText('Freigabe fehlt')
      await expect(byRole('button', 'Entwurf vergleichen')).toBeFocused()
    } finally {
      await inPage((id) => window.minimap.browser.closeTab({ tabId: id }), tabId)
    }
  })
})
