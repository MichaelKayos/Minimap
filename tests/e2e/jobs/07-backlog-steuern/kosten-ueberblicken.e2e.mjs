// Job 07 „Backlog steuern“, Use Case 11 (job.md): die Kosten des Ordners auf der Seite „Kosten“ (kosten/06)
// und die Seiten für Feature, Ticket und Session (kosten/07); „Für das Team speichern“ (kosten/09).
import { access, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { host } from '../../support/driver.mjs'
import { byRole, e2eRoot, expect, innerText, keys, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project } from '../../support/shared.mjs'
import { historyBackKeys } from '../../support/system.mjs'
import { backlog, openBacklog, ticket, ticketTwo, useStartState } from './ausgangslage.mjs'

/**
 * Die Session des Fixture-Transkripts: zwei Antworten von Opus 4.5 am 10. Dezember 2026,
 * geschätzt 0,07 $ (2000 Eingabe, 2000 Ausgabe, 20 000 Cache lesen), gemeldet 0,12 $. */
const costSession = '00000000-0000-4000-8000-000000000061'
const fixture = fileURLToPath(new URL('../../../../fixtures/kosten/transkript-mit-verbrauch.jsonl', import.meta.url))
const transcript = join(e2eRoot, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'), `${costSession}.jsonl`)
const csvFile = join(e2eRoot, 'kosten-export.csv')
/**
 * Die Momentaufnahme fürs Team; der Rechner heißt im E2E `E2E-Rechner.local` (`tests/fakes/platform.ts`), die
 * vorgegebene Bezeichnung ist darum `E2E-Rechner`, der Dateiname sie als sicherer Name.
 */
const teamEntry = '.minimap/usage/e2e-rechner.json'
const teamFile = join(project, ...teamEntry.split('/'))
/** Die Ordner, die „Für das Team speichern“ anlegen kann, der äußere zuerst. */
const teamFolders = [join(project, '.minimap'), join(project, '.minimap', 'usage')]

/** @param {string} path */
const exists = (path) =>
  access(path).then(
    () => true,
    () => false
  )

const main = () => byRole('main', 'Hauptbereich')
const costsPage = () => byRole('region', 'Features', main())

/**
 * Das Fixture mit dem Arbeitsordner Nordlicht in jeder Nachricht, wie Claude Code ihn schreibt: Ohne `cwd`
 * gehört die Session zu keiner Umgebung, fehlt in der Session-Liste und hat auf den Kostenseiten keinen Titel.
 * @param {string} file
 */
async function inNordlicht(file) {
  const lines = (await readFile(file, 'utf8')).trimEnd().split('\n')
  const placed = lines.map((line) => {
    const entry = JSON.parse(line)
    return JSON.stringify(entry.type === 'user' || entry.type === 'assistant' ? { ...entry, cwd: project } : entry)
  })
  return `${placed.join('\n')}\n`
}

/** Zurück im Verlauf über die Tastatur: Alt+← (unter macOS Cmd+[). */
const historyBack = () => keys(...historyBackKeys)

nordlicht(({ openProject }) => {
  test.describe('Backlog steuern › Kosten überblicken', () => {
    useStartState()

    /** Der äußerste Ordner, den der Test angelegt hat; ohne ihn gab es beide schon. */
    let createdFolder = /** @type {string | undefined} */ (undefined)

    test.beforeEach(async () => {
      const existing = await Promise.all(teamFolders.map(exists))
      createdFolder = teamFolders[existing.indexOf(false)]
      await writeFile(transcript, await inNordlicht(fixture))
      // Die Session hängt an #02, wie nach „Session am Ticket starten“.
      await writeFile(ticket('02-zwei.md'), `---\nsessions: ["${costSession}"]\n---\n${ticketTwo}`)
    })
    test.afterEach(async () => {
      await rm(transcript, { force: true })
      await rm(csvFile, { force: true })
      // Nur, was der Test angelegt hat: gab es `.minimap/usage/` schon, nur die eigene Datei.
      await rm(createdFolder ?? teamFile, { recursive: true, force: true })
    })

    // 1. Nordlicht öffnen, Feature Backlog, „Kosten“ → Überschrift „Kosten“, „Sessions dieses Rechners“.
    // 2. Zeitraum „Alles“ → Summe „0,07 $ geschätzt“ und „0,12 $ gemeldet“, Zeile Alpha mit „100 % des Ordners“.
    // 3. Teuerste Sessions → „Kosten ansehen“ an „#02 · Alpha“, ohne die Sessions der Vorlage ohne Verbrauch.
    // 4. „CSV exportieren“, im Speichern-Dialog des Systems einen Ort wählen → „CSV gespeichert.“
    // 5. Die Datei auf der Platte: Kopfzeile, je Tag eine Zeile der Session mit Ticket, ohne Pfade.
    // 6. „Für das Team speichern“ → ruhiges Wort mit `.minimap/usage/e2e-rechner.json`; die Datei im Ordner nennt
    //    die Session mit #02, ohne Pfade.
    // 7. Zeile „Alpha“ → Seite des Features mit „Feature, jede Session einmal“ und „CSV des Features“, ohne
    //    „Preise konfigurieren“; „Zwei“ → Seite des Tickets mit „Ticket öffnen“; „Kosten ansehen“ → Seite der
    //    Session mit Kennung, gemeldetem Betrag und Kennzahlen. Dreimal Alt+← → wieder die Übersicht; die
    //    Überschrift hat jedes Mal den Fokus.
    // 8. Zurück-Link „Feature Backlog“ → die Übersicht der Features.
    test('Die Kosten des Ordners stehen nach Feature und Session da und landen als CSV auf der Platte', async () => {
      test.setTimeout(120_000)
      const save = await host.mockDialog('chooseSaveFile')
      try {
        await save.resolveWith(csvFile)

        await test.step('Nordlicht öffnen, im Feature Backlog „Kosten“ wählen', async () => {
          await openProject()
          await openBacklog()
          await byRole('button', 'Kosten', backlog()).click()
          await expect(byRole('heading', 'Kosten', main())).toBeFocused()
          await expect(main()).toContainText('Sessions dieses Rechners')
        })

        await test.step('Zeitraum „Alles“ wählen', async () => {
          await byRole('button', 'Alles', byRole('group', 'Zeitraum', main())).click()
          await expect(main()).toContainText(/0,07\s\$\s*geschätzt/, innerText)
          await expect(main()).toContainText(/0,12\s\$\s*gemeldet/, innerText)
          await expect(costsPage()).toContainText(/Alpha[\s\S]*100\s%\sdes Ordners/, innerText)
        })

        await test.step('Die teuersten Sessions ansehen', async () => {
          const top = byRole('region', 'Teuerste Sessions', main())
          await expect(top).toContainText(/Kosten ansehen[\s\S]*#02 · Alpha/, innerText)
          // Die Sessions der Vorlage haben keinen Verbrauch und gehören nicht dazu.
          await expect(top).not.toContainText('Dateiliste überarbeiten')
        })

        await test.step('„CSV exportieren“ und im Dialog des Systems einen Ort wählen', async () => {
          await byRole('button', 'CSV exportieren', main()).click()
          await expect(main()).toContainText('CSV gespeichert.')
          await expect.poll(async () => (await save.calls()).length).toBe(1)
        })

        await test.step('Die Datei auf der Platte hat je Tag eine Zeile der Session, ohne Pfade', async () => {
          const lines = (await readFile(csvFile, 'utf8')).trimEnd().split('\r\n')
          expect(lines[0]).toMatch(/^session_id,provider,model,/)
          expect(lines).toHaveLength(2)
          expect(lines[1]).toContain(`${costSession},`)
          expect(lines[1]).toContain('#02 Zwei')
          expect(lines.join('\n')).not.toContain('.scratch')
        })

        await test.step('„Für das Team speichern“ schreibt die Momentaufnahme in den Ordner', async () => {
          await byRole('button', 'Für das Team speichern', main()).click()
          await expect(main()).toContainText(`Für das Team gespeichert unter ${teamEntry}.`)
          const snapshot = JSON.parse(await readFile(teamFile, 'utf8'))
          expect(snapshot).toMatchObject({ version: 1, machine: 'E2E-Rechner', machineId: expect.any(String) })
          expect(snapshot.sessions.map((/** @type {{ sessionId: string }} */ one) => one.sessionId)).toEqual([
            costSession
          ])
          expect(snapshot.sessions[0].links.tickets).toEqual([{ feature: 'alpha', number: '02', name: '02-zwei' }])
          expect(JSON.stringify(snapshot)).not.toContain('.scratch')
        })

        await test.step('Vom Feature über das Ticket zur Session und mit Alt+← zurück', async () => {
          await byRole('button', /Alpha/, costsPage()).first().click()
          await expect(byRole('heading', 'Alpha', main())).toBeFocused()
          await expect(main()).toContainText('Feature, jede Session einmal')
          await expect(byRole('button', 'CSV des Features', main())).toBeVisible()
          await expect(byRole('button', 'Preise konfigurieren', main())).toHaveCount(0)

          await byRole('button', 'Zwei', main()).click()
          await expect(byRole('heading', /#02\s+Zwei/, main())).toBeFocused()
          await expect(byRole('button', 'Ticket öffnen', main())).toBeVisible()
          await expect(main()).toContainText(/Kosten ansehen[\s\S]*0,07\s\$/, innerText)

          await byRole('button', 'Kosten ansehen', main()).first().click()
          await expect(byRole('heading', 'Kosten ansehen', main())).toBeFocused()
          await expect(main()).toContainText(costSession)
          await expect(main()).toContainText(/0,12\s\$\s*gemeldet/, innerText)
          await expect(byRole('region', 'Kennzahlen', main())).toContainText('Werkzeugaufrufe')
          await expect(byRole('button', 'CSV der Session', main())).toBeVisible()

          await historyBack()
          await expect(byRole('heading', /#02\s+Zwei/, main())).toBeFocused()
          await historyBack()
          await expect(byRole('heading', 'Alpha', main())).toBeFocused()
          await historyBack()
          await expect(byRole('heading', 'Kosten', main())).toBeFocused()
        })

        await test.step('Zurück-Link „Feature Backlog“', async () => {
          await byRole('button', 'Feature Backlog', main()).first().click()
          await expect(backlog()).toBeVisible()
        })
      } finally {
        await save.restore()
      }
    })
  })
})
