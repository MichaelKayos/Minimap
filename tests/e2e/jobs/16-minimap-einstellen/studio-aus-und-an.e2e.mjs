// Job 16 „Minimap einstellen“, Use Case 5 (job.md, erweiterungen/36). Echt sind die Liste der Erweiterungen, die
// Routen des Design-Studios im Hauptprozess (`switchMainPlugins`) und der Rahmen des Fensters: Ribbon-Bereich, Seite
// und mit ihm die Assistenten des Studios (Einstieg „Idee ausarbeiten“ in seiner Seitenleiste, erweiterungen/31) gehen
// mit dem Schalter, ohne Neustart. Beiträge im Einzelnen prüfen
// tests/unit/renderer/src/plugins/design-studio.node.test.ts, die Tabs tests/unit/renderer/src/stores/
// browser-tabs.studio-off.test.ts und die Reiter tests/unit/renderer/src/components/studio/StudioPanel.tabs.test.ts.
// Die zweite Journey: Ein Auftrag des Studios wartet auf eine beschäftigte Session (Warteschlange der Übergaben im
// Hauptprozess, `running`); Abschalten fragt wie bei den Turns der Inbox. Dass die Pipe des MCP-Servers „studio“ mit dem
// Abschalten schließt, prüfen tests/unit/main/ipc/plugins/design-studio.test.ts und
// tests/unit/main/studio/tool-server-run.test.ts: Eine Session mit dem Werkzeugsatz „studio“ startet nur das
// Studio selbst, über Claude Code mit `--mcp-config`, das die Ersatz-CLI nicht nachbildet.
import { mkdir, rm, rmdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, expect, inPage, test } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import { group, outlineEntry, settingsButton, useStartState } from './ausgangslage.mjs'

/** Der Schalter des Design-Studios; sein Name trägt dahinter die Kennung. */
const studioSwitch = () => byRole('checkbox', /^Design-Studio/, group('Erweiterungen'))
/** Der Bereich „Studio“ im Ribbon; sein Name trägt den Zähler. */
const studioArea = () => byRole('button', /^Studio(,|$)/, byRole('navigation', 'Bereiche'))
/** „Idee ausarbeiten“ im Bereich „Studio“ der Seitenleiste öffnet das Interview (Assistenten, erweiterungen/31). */
const interviewButton = () => byRole('button', 'Idee ausarbeiten', byRole('complementary', 'Seitenleiste'))
/** Die Rückfrage vor dem Abschalten, solange ein Auftrag wartet (erweiterungen/36). */
const switchOffQuestion = () =>
  byRole('alertdialog', '1 Auftrag des Studios wird nicht zugestellt. Design-Studio abschalten?')

const studioFolder = join(project, '.minimap', 'studio')
const prototype = 'pr-01m9fh5nt0garhjtdh'
/** „Dateiliste überarbeiten“ aus Nordlicht (`seedFixtures`): beschäftigt, ohne Terminal in Minimap; ein Auftrag wartet. */
const busySession = '00000000-0000-4000-8000-000000000002'

/** Ein Prototyp von außen, wie ihn das Studio anlegt, mit seiner Seite. */
async function placePrototype() {
  await mkdir(join(studioFolder, 'prototypes'), { recursive: true })
  await writeFile(join(studioFolder, 'seite.html'), '<!doctype html><title>Seite</title><button>Speichern</button>')
  const text = JSON.stringify({
    schema_version: 1,
    id: prototype,
    name: 'Seite',
    created_at: '2026-12-21T09:00:00Z',
    source: { kind: 'file', path: '.minimap/studio/seite.html' }
  })
  await writeFile(join(studioFolder, 'prototypes', `${prototype}.json`), `${text}\n`)
}

/**
 * Eine Rückmeldung am Prototyp und ein Auftrag damit an die beschäftigte Session, über die Kanäle, die Vorschau und
 * „Senden“ des Studios nutzen. Der Weg dorthin über Gast und Notiz ist Sache von Job 17; hier zählt nur, dass ein
 * Auftrag wartet. Gibt den Stand des Auftrags.
 */
function sendWaitingHandoff() {
  return inPage(
    async ({ prototype, session }) => {
      const note = 'an-01m9j631vryj1tbam6'
      const created = await window.minimap.studioNotes.create({
        id: note,
        prototype,
        route: '/',
        viewport: { width: 800, height: 600 },
        // Die App legt eine Rückmeldung nur mit Zielen oder einem Bereich an.
        area: { x: 10, y: 10, width: 120, height: 40 },
        comment: 'Knopf größer'
      })
      if (!('ok' in created)) return created.reason
      const sent = await window.minimap.studioHandoffs.send({
        id: 'ho-01m9j8wh4r6m9wcn36',
        prototype,
        session,
        instruction: 'Überarbeite die Seite.',
        items: [{ note, version: created.version, no: '01' }]
      })
      return 'ok' in sent ? sent.state : sent.reason
    },
    { prototype, session: busySession }
  )
}

/** Löscht, was die Journey vom Studio anlegt: Prototyp, Notiz, Auftrag und das Journal der Aufträge im Profil. */
async function clearStudio() {
  await rm(studioFolder, { recursive: true, force: true })
  await rmdir(join(project, '.minimap')).catch(() => undefined)
  await rm(join(await host.paths.userData(), 'studio-handoffs.json'), { force: true })
}

nordlicht(({ openProject }) => {
  test.describe('Minimap einstellen › Das Design-Studio abschalten', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen → „Studio“ im Ribbon.
    // 2. „Einstellungen“, „Erweiterungen“, das Design-Studio abhaken → „aus“; „Studio“ fehlt im Ribbon.
    // 3. Das Design-Studio anhaken → „an“; „Studio“ ist zurück.
    // 4. „Studio“ im Ribbon → die Liste „Prototypen“ und „Idee ausarbeiten“ in der Seitenleiste.
    test('Abschalten nimmt Bereich und Knöpfe des Studios ohne Neustart weg, Einschalten bringt sie zurück', async () => {
      await test.step('Das Studio ist an', async () => {
        await openProject()
        await expect(studioArea()).toBeVisible()
      })

      await test.step('Das Design-Studio abhaken', async () => {
        await settingsButton().click()
        await outlineEntry('Erweiterungen').click()
        await expect(studioSwitch()).toBeChecked()
        await studioSwitch().click()
        await expect(studioSwitch()).not.toBeChecked()
        await expect(studioSwitch()).toHaveAccessibleDescription('aus')
        await expect(studioArea()).toHaveCount(0)
      })

      await test.step('Das Design-Studio anhaken', async () => {
        await studioSwitch().click()
        await expect(studioSwitch()).toBeChecked()
        await expect(studioSwitch()).toHaveAccessibleDescription(/^an · Hauptteil (startbereit|aktiv)$/)
        await expect(studioArea()).toBeVisible()
      })

      await test.step('„Studio“ im Ribbon zeigt die Prototypen', async () => {
        await studioArea().click()
        await expect(byRole('heading', 'Prototypen', byRole('complementary', 'Seitenleiste'))).toBeVisible()
        await expect(interviewButton()).toBeVisible()
      })
    })
  })

  test.describe('Minimap einstellen › Das Design-Studio mit wartendem Auftrag abschalten', () => {
    useStartState()
    test.beforeEach(clearStudio)
    test.afterEach(clearStudio)

    // 1. Umgebung Nordlicht mit einem Prototyp öffnen, ein Auftrag an „Dateiliste überarbeiten“ → er wartet (die Session ist
    //    beschäftigt).
    // 2. „Einstellungen“, „Erweiterungen“, das Design-Studio abhaken → die Rückfrage „1 Auftrag des Studios wird nicht
    //    zugestellt. Design-Studio abschalten?“.
    // 3. „Abbrechen“ → das Design-Studio bleibt „an“, „Studio“ steht im Ribbon.
    // 4. Das Design-Studio abhaken, „Design-Studio abschalten“ → „aus“; „Studio“ fehlt im Ribbon.
    test('Wartet ein Auftrag, fragt das Abschalten vorher; „Abbrechen“ lässt das Studio an', async () => {
      await test.step('Nordlicht öffnen, ein Auftrag wartet', async () => {
        await placePrototype()
        await openProject()
        expect(await sendWaitingHandoff()).toBe('waiting')
      })

      await test.step('Das Design-Studio abhaken: Rückfrage wie beim Beenden', async () => {
        await settingsButton().click()
        await outlineEntry('Erweiterungen').click()
        await studioSwitch().click()
        await expect(switchOffQuestion()).toBeVisible()
      })

      await test.step('„Abbrechen“: Das Studio bleibt an', async () => {
        await byRole('button', /^Abbrechen/, switchOffQuestion()).click()
        await expect(switchOffQuestion()).toHaveCount(0)
        await expect(studioSwitch()).toBeChecked()
        await expect(studioSwitch()).toHaveAccessibleDescription(/^an · Hauptteil (startbereit|aktiv)$/)
        await expect(studioArea()).toBeVisible()
      })

      await test.step('„Design-Studio abschalten“: Es ist aus', async () => {
        await studioSwitch().click()
        await byRole('button', 'Design-Studio abschalten', switchOffQuestion()).click()
        await expect(studioSwitch()).not.toBeChecked()
        await expect(studioSwitch()).toHaveAccessibleDescription('aus')
        await expect(studioArea()).toHaveCount(0)
      })
    })
  })
})
