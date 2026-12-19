// Eigenschaft: Die Seitenleiste steht im echten Fenster bündig. In Sessions, Dateien, Worktrees und Studio beginnen
// der Name des Bereichs und die ersten Zeilen bei 16 px (app-rahmen/66). Ohne Gruppierung beginnt auch die Zeile
// einer Session bei 16 px, ohne Pfeilspalte, und hinter dem Titel steht „· Feature › Nr“ nur, wenn es bei 252 px
// ganz in die Zeile passt (app-rahmen/73). happy-dom misst kein Layout. Übernommen aus 22c und 22h (testing/58);
// Wörter und Ordnung prüfen SidePanel.heading.test.ts, session-flat-list.node.test.ts und SessionTree.flat.test.ts.
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { sessionTitles } from '../fixtures/fixtures.mjs'
import { Key, expect, find, inPage, keys, test } from '../support/harness.mjs'
import { setSettings, writeSettingsFile } from '../support/start-state.mjs'
import { aside, choose, treeProject as project, seedTicket, scratch, showSessions } from '../support/session-tree.mjs'
import { nordlicht } from '../support/nordlicht.mjs'

/** Ein Feature mit Ticket und ein Clickdummy ohne Prototyp: Studio zeigt ihn unter „Nicht eingerichtet“. */
const feature = join(project, '.scratch', 'kopf')
const clickdummyFolder = join(feature, 'prototype', 'karte')
const filterToggle = () => find('#sidebar-panel-sessions .sidebar-heading [data-action="filter"]')
const displayItem = (word) =>
  find(`[role="menuitemradio"]*=${word}`, find('#sidebar-panel-sessions [data-group="display"]'))

/**
 * Wo Name und erste Zeilen eines Bereichs beginnen, in px vom linken Rand der Seitenleiste: der Text des
 * Namens (der Knopf rückt nur seine Fläche nach links) und je Zeile der Beginn ihres Inhalts nach dem Innenabstand.
 */
const lefts = (area, selectors) =>
  inPage(
    ({ area, selectors }) => {
      const edge = document.querySelector('aside#environment-explorer').getBoundingClientRect().left
      const panel = document.getElementById(`sidebar-panel-${area}`)
      const name = panel.querySelector('h2 .heading-link span') ?? panel.querySelector('h2')
      const range = document.createRange()
      range.selectNodeContents(name)
      const start = (element) => {
        const style = getComputedStyle(element)
        return element.getBoundingClientRect().left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth)
      }
      return {
        heading: Math.round(range.getBoundingClientRect().left - edge),
        content: Object.fromEntries(
          selectors.map((selector) => {
            const element = panel.querySelector(selector)
            return [selector, element ? Math.round(start(element) - edge) : null]
          })
        )
      }
    },
    { area, selectors }
  )

/**
 * Die Zeile einer Session ohne Gruppierung: wo ihr Inhalt beginnt, ob sie eine Pfeilspalte hat, und ob
 * „Feature › …“ steht und ob es mit ihm ganz in den Titel passt.
 */
const measureRow = (title) =>
  inPage((title) => {
    const edge = document.querySelector('aside#environment-explorer').getBoundingClientRect().left
    const row = document.querySelector(`#session-tree li[aria-label^="${title}, "]`)
    const box = row.querySelector('.title')
    const hint = row.querySelector('.where-hint')
    const hidden = hint?.hidden ?? null
    let fits = null
    if (hint) {
      hint.hidden = false
      fits = box.scrollWidth <= box.clientWidth
      hint.hidden = hidden
    }
    return {
      start: Math.round(row.firstElementChild.getBoundingClientRect().left - edge),
      chevron: !!row.querySelector('.chevron'),
      hint: hint?.textContent.trim() ?? null,
      hidden,
      fits
    }
  }, title)

/** Wählt eine Anzeige im Menü „Filtern“ der Sessions und schließt es wieder. */
async function display(word) {
  await filterToggle().click()
  await displayItem(word).click()
  await expect(displayItem(word)).toHaveAttribute('aria-checked', 'true')
  await keys(Key.Escape)
}

nordlicht(({ openProject }) => {
  test.describe('Eigenschaft › Seitenleiste bündig', () => {
    test.beforeAll(async () => {
      await mkdir(clickdummyFolder, { recursive: true })
      await writeFile(join(clickdummyFolder, 'clickdummy.html'), '<!doctype html><title>Karte</title>\n')
      await mkdir(join(feature, 'issues'), { recursive: true })
      await writeFile(join(feature, 'spec.md'), '---\ndescription: "Test der Kopfzeile."\n---\n# Kopf\n')
      await writeFile(join(feature, 'issues', '01-kopf.md'), '# 01: Kopf\n\n**Status:** ready-for-agent\n')
      await seedTicket()
    })

    test.afterAll(async () => {
      await rm(feature, { recursive: true, force: true })
      await rm(scratch, { recursive: true, force: true })
    })

    test.afterEach(async () => {
      // Anzeige und Bereich bleiben je Ordner im Profil: Gruppiert und Dateien, wie die Fälle danach sie erwarten.
      await writeSettingsFile({ sessionTreeGrouping: {} })
      await setSettings({ sessionTreeGrouping: {} })
      if (
        await aside()
          .isVisible()
          .catch(() => false)
      )
        await choose('explorer')
    })

    test('Name und erste Zeilen beginnen in Sessions, Dateien, Arbeitsständen mit Worktrees und Studio bei 16 px', async () => {
      await openProject()
      // Je Bereich: die Zeilen, die gemessen werden, und worauf zu warten ist. Der Chip „Filter aktiv“ steht nur mit
      // einem Filter (app-rahmen/72), der Hauptordner unter Worktrees fehlt ohne Git; dann steht dort ein zentrierter
      // Hinweis. Dateien hat kein Suchfeld mehr (app-rahmen/63), dort steht der Baum gleich unter der Kopfzeile.
      const cases = [
        ['sessions', ['.filter-line', '#session-tree li[role="treeitem"]'], '#session-tree'],
        ['explorer', ['[role="tree"] li[role="treeitem"]'], '[role="tree"] li[role="treeitem"]'],
        // Die Worktrees stehen als Gruppe unter Arbeitsstände (M15, 74): deren Name und die Zeile des Hauptordners.
        ['workContexts', ['#sidebar-panel-worktrees .main-row'], '#sidebar-panel-worktrees :is(.main-row, .empty)'],
        ['studio', ['.side-section', '[data-studio-unset]'], '[data-studio-unset]']
      ]
      for (const [area, selectors, ready] of cases) {
        // Der Abschnitt Sessions steht im Workspace, seit es den eigenen Bereich nicht mehr gibt.
        await choose(area === 'sessions' ? 'workspace' : area)
        const panel = find(`#sidebar-panel-${area}`)
        await expect(panel).toBeVisible()
        await expect(find(ready, panel)).toBeAttached()
        const measured = await lefts(area, selectors)
        expect(measured.heading, `${area}: Name`).toBe(16)
        for (const [selector, left] of Object.entries(measured.content)) {
          if (left !== null) expect(left, `${area}: ${selector}`).toBe(16)
        }
      }
    })

    test('Ohne Gruppierung beginnt die Zeile bei 16 px, „Feature › Nr“ steht bei 252 px nur, wenn es passt', async () => {
      await openProject()
      await showSessions()
      expect(Math.round((await aside().boundingBox()).width)).toBe(252)
      await expect(find('#session-tree li.kind-ticket')).toBeVisible({ timeout: 20_000 })
      await display('Ohne Gruppierung')
      await expect(find('#session-tree li.kind-ticket')).not.toBeAttached()
      const row = await measureRow(sessionTitles.active)
      expect(row.start, 'Inhalt der Zeile').toBe(16)
      expect(row.chevron).toBe(false)
      expect(row.hint).toBe('· Baum › 01')
      // Steht der Hinweis, passt er ganz; passt er nicht, entfällt er.
      expect(row.hidden).toBe(!row.fits)
      await display('Gruppiert')
      await expect(find('#session-tree li.kind-ticket')).toBeVisible()
    })
  })
})
