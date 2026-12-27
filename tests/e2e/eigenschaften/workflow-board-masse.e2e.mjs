// Eigenschaft: Das Workflow-Board hält seine Maße im echten Fenster: Der Schalter „Nur offene“ springt
// nicht, die Liste neben den Details rollt bei 1200 px nicht seitlich, die Aktionen bei 1200 × 800 stehen
// in einer Zeile, und bei 640 px läuft nichts über (workflow-board/28, 46). happy-dom misst kein Layout.
// Übernommen aus dem alten Fall 04-workflow-board (testing/48, testing/54).
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, exists, expect, find, inPage, innerText, pause, test, waitUntil } from '../support/harness.mjs'
import { host } from '../support/driver.mjs'
import { project, showFeatures } from '../support/shared.mjs'
import { nordlicht } from '../support/nordlicht.mjs'

const scratch = join(project, '.scratch')
// Die geteilte Workflow-Konfiguration liegt in `.minimap/`, unabhängig vom Basisordner.
const minimapDir = join(project, '.minimap')
const ticket = (name) => join(scratch, 'alpha', 'issues', name)

/** Feature Alpha mit drei Tickets im alten Format; #03 mit langem Titel und langer Beschreibung. */
async function seedAlpha() {
  await rm(scratch, { recursive: true, force: true })
  await rm(minimapDir, { recursive: true, force: true })
  await mkdir(join(scratch, 'alpha', 'issues'), { recursive: true })
  await writeFile(join(scratch, 'alpha', 'spec.md'), '---\ndescription: "Erstes Feature."\n---\n# Alpha\n')
  await writeFile(
    ticket('01-eins.md'),
    '# 01: Eins\n\n**What to build:** Grundlage.\n\n**Status:** resolved\n\n- [x] fertig\n'
  )
  await writeFile(
    ticket('02-zwei.md'),
    '# 02: Zwei\n\n**What to build:** Baut auf Eins auf.\n\n**Blocked by:** 01\n\n' +
      '**Status:** ready-for-agent — mit Kommentar\n\n## Abnahmekriterien\n\n- [ ] a\n- [ ] b\n\n## Comments\n'
  )
  // Ein langer Titel mit einem langen Wort, eine lange Beschreibung: Sie dürfen die Liste nicht verbreitern (workflow-board/46).
  await writeFile(
    ticket('03-drei.md'),
    '# 03: Drei mit einem langen Titel und der ' +
      'Donaudampfschifffahrtsgesellschaftskapitänsmützenhalterungsvorschrift\n\n' +
      `**What to build:** ${'Eine Beschreibung, die über viele Zeilen ginge, wenn sie nicht umbräche. '.repeat(6)}\n\n` +
      '**Blocked by:** 09\n\n**Status:** needs-info\n'
  )
}

const board = () => byRole('region', 'Alpha')
const details = () => byRole('complementary', 'Ticket-Details')
const layout = (name) => byRole('button', name, board())
/** In einem schmalen Fenster liegen offene Details über dem Board: vor Klicks ins Board erst schließen. */
async function closeDetails() {
  const close = byRole('button', 'Details ausblenden (Esc)', details())
  if (await exists(close)) await close.click()
  await expect(details()).not.toBeAttached()
}

/** Ob Seite oder Board seitlich überlaufen. */
const overflows = () =>
  inPage(() =>
    [document.documentElement, document.querySelector('.workflow')].some(
      (element) => element.scrollWidth > element.clientWidth
    )
  )

/** Breite und Kopf der Liste. */
const listWidth = () =>
  inPage(() => {
    const wrap = document.querySelector('.list-wrap')
    return {
      scroll: wrap.scrollWidth,
      client: wrap.clientWidth,
      head: getComputedStyle(document.querySelector('.ticket-list thead')).position
    }
  })

/** Emuliert 1200 × 800: Die Bildschirme der CI-Runner sind kleiner, das Fenster ließe sich nicht so groß ziehen. */
async function at1200(run) {
  await host.viewport.set(1200, 800)
  try {
    await waitUntil(() => inPage(() => window.innerWidth === 1200 && window.innerHeight === 800), {
      timeoutMsg: 'Das Fenster wird nicht 1200 × 800.'
    })
    // Dass das Board nach der neuen Größe fertig gelegt ist, zeigt kein Zustand.
    await pause(300)
    return await run()
  } finally {
    await host.viewport.clear()
  }
}

nordlicht(({ openProject }) => {
  test.describe('Eigenschaft › Maße des Workflow-Boards', () => {
    let size
    test.beforeEach(seedAlpha)
    test.afterEach(async () => {
      if (size) await host.window.resize({ containing: 'Nordlicht' }, size[0], size[1])
      size = undefined
      await host.viewport.clear()
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
    })

    test('Filter, Liste, Details und schmales Fenster bleiben in ihrem Platz', async () => {
      await test.step('Umgebung Nordlicht öffnen, Board Alpha', async () => {
        await openProject()
        await showFeatures()
        // Der Bereich Feature Backlog der Seitenleiste heißt wie die Seite: die Seite im Hauptbereich.
        await find('button*=Alpha', byRole('region', 'Feature Backlog', find('main'))).click()
        await expect(board()).toBeVisible()
      })

      await test.step('„Nur offene“ ein und aus: der Schalter bleibt, wo er war, auch mit längerem Zähler', async () => {
        // ohne Namen: Gemessen wird die Lage des Schalters, nicht sein Name.
        const toggleTop = () =>
          inPage(() => Math.round(document.querySelector('.filters .toggle').getBoundingClientRect().top))
        const top = await toggleTop()
        await byRole('checkbox', 'Nur offene', board()).check()
        await expect(board()).toContainText('2 von 3 Tickets · 1 geschlossen ausgeblendet', innerText)
        expect(await toggleTop()).toBe(top)
        await byRole('checkbox', 'Nur offene', board()).uncheck()
        await expect(board()).toContainText('3 von 3 Tickets', innerText)
      })

      await test.step('Liste mit den Details von #02 bei 1200 px: zwei Zeilen je Ticket, kein seitliches Rollen', async () => {
        await layout('Liste').click()
        await byRole('button', /Zwei/, byRole('table', 'Tickets als Liste', board())).click()
        await expect(byRole('heading', '#02 Zwei', details())).toBeVisible()
        const narrow = await at1200(listWidth)
        expect(narrow.scroll).toBeLessThanOrEqual(narrow.client)
        expect(narrow.head).toBe('absolute')
      })

      await test.step('Ohne Details die Tabelle bei 1200 px: auch sie rollt nicht seitlich', async () => {
        await closeDetails()
        const wide = await at1200(listWidth)
        expect(wide.scroll).toBeLessThanOrEqual(wide.client)
        expect(wide.head).not.toBe('absolute')
      })

      await test.step('Board mit offenem Ticket bei 1200 × 800: „Neue Session“ und „Neues Ticket“ in einer Zeile', async () => {
        await layout('Board').click()
        await byRole('button', 'Zwei', board()).click()
        await expect(details()).toBeVisible()
        const actions = await at1200(() =>
          inPage(() => {
            const topOf = (selector) => Math.round(document.querySelector(selector).getBoundingClientRect().top)
            return {
              height: document.querySelector('.board-page .actions').getBoundingClientRect().height,
              session: topOf('.board-page .actions .new-session'),
              ticket: topOf('.board-page .actions .new-split .main')
            }
          })
        )
        expect(actions.height).toBeLessThanOrEqual(36)
        expect(actions.ticket).toBe(actions.session)
      })

      await test.step('Fenster 640 px schmal: Board, Ticket und Liste laufen nicht seitlich über', async () => {
        size = await host.window.size({ containing: 'Nordlicht' })
        expect(size).toBeDefined()
        await host.window.resize({ containing: 'Nordlicht' }, 640, size?.[1] ?? 800)
        await waitUntil(() => inPage(() => window.innerWidth <= 640), { timeoutMsg: 'Das Fenster wird nicht schmal.' })
        expect(await overflows()).toBe(false)
        await expect(details()).toBeVisible()
        await closeDetails()
        await layout('Liste').click()
        await expect(byRole('table', 'Tickets als Liste', board())).toBeVisible()
        expect(await overflows()).toBe(false)
        await layout('Board').click()
        expect(await overflows()).toBe(false)
      })
    })
  })
})
