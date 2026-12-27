// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 10 (job.md, agent-driven-interactions/60). In der ersten Journey
// ist der Agent nachgebaut (`tests/fakes/mcp-agent.ts`): Eine Terminal-Session bekommt bei eingeschalteten
// Interaktionen den Server `minimap` über `--mcp-config` (Q96, ADR 0047); der Agent ruft `interactions_define-component`,
// `interactions_create` und `interactions_responses`. Die zweite Journey spielt den Agenten über die App-Daten im Profil:
// `interaction-components.json` hält, was `interactions_define-component` speicherte, `interactions.json` die Verwendung mit
// `interactions_create`, die der Host schon hinter dem Katalog aufgelöst hat. Auflösung, Feldprüfung und Versionen im
// Einzelnen prüfen component.test.ts, component-use.test.ts und quick-component.test.ts, den Baustein
// ComponentBlock.test.ts.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, page, restartApp, test } from '../../support/harness.mjs'
import { agentCall, agentCallOnceBound, agentTools, clearAgent, requestAgent } from '../../support/mcp-agent.mjs'
import { allSessions, project } from '../../support/shared.mjs'
import { folderKey } from '../../support/folders.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  componentUse,
  openDecisionsAfterRestart,
  removeComponents,
  removeDecisions,
  seedComponents,
  useStartState
} from './ausgangslage.mjs'
import { writeDecisions } from '../../support/decisions.mjs'

const options = (...labels) => labels.map(([id, label]) => ({ id, label }))

/** Die Definition, die der Agent mit `interactions_define-component` speicherte. */
const definition = {
  id: 'release.check',
  version: 1,
  title: 'Release-Check',
  fields: [
    {
      id: 'decision',
      kind: 'choice',
      label: 'Wie sollen wir fortfahren?',
      options: options(['pilot', 'Pilotgruppe erweitern'], ['hold', 'Noch warten'])
    },
    { id: 'reason', kind: 'text', label: 'Wichtigster Grund' },
    { id: 'todo', kind: 'notes', label: 'Nächste Schritte', optional: true },
    { id: 'cost', kind: 'number', label: 'Mehrkosten in Euro', optional: true },
    {
      id: 'areas',
      kind: 'many',
      label: 'Betroffene Bereiche',
      options: options(['import', 'Import'], ['export', 'Export']),
      optional: true
    }
  ]
}

/** Die Verwendung mit `interactions_create`, wie der Speicher sie hält. */
const use = (subject) => ({
  type: 'component',
  componentId: 'release.check',
  version: 1,
  inputs: { subject },
  definition
})

const decisionsFile = join(e2eRoot, 'profile', 'interactions.json')
const settingsFile = join(e2eRoot, 'profile', 'interaction-settings.json')
const interactions = (tool, input) => agentCall('minimap', tool, input)
const newSessionDialog = () => byRole('dialog', 'Neue Session')
const main = () => page().getByRole('main')
// ohne Namen: Der Rahmen und der Baustein tragen beide den Titel der Frage; der Baustein trägt seine Prüfkennung.
const block = () => main().locator('[data-test="block-component"]')
// ohne Namen: Der Kopf ist eine Zeile ohne eigene Rolle.
const head = () => block().locator('.component-head')
const radio = (name) => byRole('radio', name, block())
const textbox = (name) => byRole('textbox', new RegExp(`^${name}`), block())
const send = () => byRole('button', /^Senden/, main())

/** Was der Agent im Speicher liest: die Datei im Profil. */
const stored = async () => JSON.parse(await readFile(decisionsFile, 'utf8'))
const recordOf = (file, id) => Object.values(file.environments)[0].interactions[id]
const latestOf = async (id) => recordOf(await stored(), id)?.revisions.at(-1)
const eventsOf = async (id) => (await latestOf(id))?.interaction.events ?? []

/** Nordlicht öffnen, „Entscheidungen“, die Frage `subject` wählen. */
async function openUse(restartAndOpenProject, subject) {
  await openDecisionsAfterRestart(restartAndOpenProject)
  await byRole('navigation', 'Fragen', main())
    .getByRole('button', { name: new RegExp(`^${subject}`) })
    .click()
  await expect(block()).toBeVisible()
}

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Eine eigene Komponente beantworten', () => {
    useStartState()
    test.afterEach(async () => {
      await clearAgent()
      await rm(settingsFile, { force: true })
      await removeDecisions()
      await removeComponents()
    })
    test.afterAll(async () => {
      // Der Speicher hält die gelesenen Fragen bis zum Ende der App; die nächsten Fälle sollen keine sehen.
      await restartApp()
    })

    test('Die Definition des Agenten steht im Katalog und als Frage; gesendet wird genau einmal, was sie erlaubt', async () => {
      let interactionId
      await test.step('Interaktionen für Nordlicht an, Terminal-Session mit Claude: der Agent hat `minimap` mit den Interaktionsseiten', async () => {
        await writeFile(settingsFile, JSON.stringify({ [folderKey(project)]: { enabled: true } }))
        await requestAgent('00000000-0000-4000-8000-000000000060', 'komponente60')
        await restartAndOpenProject()
        await byRole('button', 'Mit Optionen').click()
        await byRole('combobox', 'Session-Art', newSessionDialog()).selectOption({ label: 'Terminal' })
        await byRole('button', /^Starten/, newSessionDialog()).click()
        expect((await agentTools()).minimap).toEqual(
          expect.arrayContaining(['interactions_define-component', 'interactions_create', 'interactions_responses'])
        )
      })

      await test.step('Der Agent speichert „Release-Check“ und fragt damit: „Entscheidung Offen“ an der Session, im Katalog „Eigene · Version 1“ mit fünf Feldern', async () => {
        // Bis die App die Session kennt, wartet der Aufruf an der Tür.
        const saved = await agentCallOnceBound('minimap', 'interactions_define-component', {
          requestKey: 'release-check-1',
          action: 'save',
          definition
        })
        expect(saved.value).toMatchObject({ componentId: 'release.check', version: 1, state: 'saved' })
        const asked = await interactions('interactions_create', {
          requestKey: 'pilotstart-1',
          content: {
            type: 'component',
            componentId: 'release.check',
            version: 1,
            inputs: { subject: 'Pilotstart am Montag' }
          },
          waitMs: 0
        })
        expect(asked.isError).toBe(false)
        interactionId = asked.value.interactionId
        // Die neue Session steht offen im Workspace; ihr Kopf nennt die Frage.
        await expect(byRole('button', 'Entscheidung Offen', main())).toBeVisible()
        await allSessions()
        await byRole('button', /^Entscheidungen · 1 offen/, main()).click()
        await byRole('button', 'Komponenten', main()).click()
        const shelf = byRole('region', 'Eigene Komponenten', main())
        await expect(shelf).toContainText('Release-Check')
        await expect(shelf).toContainText('Eigene · Version 1')
        await shelf.getByText('Release-Check').click()
        // ohne Namen: Die Felder sind eine Liste ohne eigene Überschrift-Bindung.
        await expect(shelf.locator('[data-test="component-fields"] li')).toHaveCount(5)
        await byRole('button', 'Zu den Entscheidungen', main()).click()
      })

      await test.step('Die Frage wählen: Titel und Version als Kopf, die Felder ohne Vorauswahl, Senden gesperrt', async () => {
        await byRole('navigation', 'Fragen', main())
          .getByRole('button', { name: /^Pilotstart am Montag/ })
          .click()
        await expect(head()).toHaveText('Release-Check · Version 1')
        await expect(radio('Noch warten')).not.toBeChecked()
        await expect(send()).toBeDisabled()
      })

      await test.step('„Noch warten“, Grund und „viel“ als Mehrkosten: „Keine Zahl“, Senden bleibt gesperrt', async () => {
        await radio('Noch warten').check()
        await textbox('Wichtigster Grund').fill('Der Migrationstest fehlt.')
        await textbox('Mehrkosten in Euro').fill('viel')
        await expect(block().getByText('Keine Zahl')).toBeVisible()
        await expect(send()).toBeDisabled()
      })

      await test.step('„0“ als Mehrkosten: das Wort verschwindet, Senden frei, im Profil noch kein Ereignis', async () => {
        await textbox('Mehrkosten in Euro').fill('0')
        await expect(block().getByText('Keine Zahl')).toHaveCount(0)
        await expect(send()).toBeEnabled()
        expect(await eventsOf(interactionId)).toEqual([])
      })

      await test.step('„Senden“: im Profil genau eine Antwort mit ID, Version und nur den Werten der Definition', async () => {
        await send().click()
        await expect.poll(async () => (await eventsOf(interactionId)).map((event) => event.kind)).toEqual(['answer'])
        expect((await eventsOf(interactionId))[0].payload).toEqual({
          componentId: 'release.check',
          version: 1,
          values: { decision: 'hold', reason: 'Der Migrationstest fehlt.', cost: 0 }
        })
      })

      await test.step('Der Agent liest die Antwort und bestätigt sie: „Zugestellt“, kein zweites Ereignis', async () => {
        const read = await interactions('interactions_responses', { interactionId, afterSequence: 0 })
        expect(read.value.events.map((event) => event.payload)).toEqual([
          {
            componentId: 'release.check',
            version: 1,
            values: { decision: 'hold', reason: 'Der Migrationstest fehlt.', cost: 0 }
          }
        ])
        const acknowledged = await interactions('interactions_responses', {
          interactionId,
          afterSequence: read.value.cursor,
          ackThrough: read.value.cursor
        })
        expect(acknowledged.value.acknowledged).toBe(read.value.cursor)
        await expect(main()).toContainText('Zugestellt')
        expect(await eventsOf(interactionId)).toHaveLength(1)
      })
    })

    test('Abgebrochen und nach dem Neustart wieder aufgenommen: die Werte stehen noch, gesendet ist nichts', async () => {
      await test.step('Der Agent fragt mit „Release-Check“: die Frage ohne Vorauswahl', async () => {
        await seedComponents([definition])
        await writeDecisions({ 'komponente-2': componentUse('komponente-2', use('Rollout im Januar')) })
        await openUse(restartAndOpenProject, 'Rollout im Januar')
        await expect(radio('Pilotgruppe erweitern')).not.toBeChecked()
      })

      await test.step('„Pilotgruppe erweitern“ und „12,5“ wählen, dann abbrechen: die Auswahl steht im Profil, kein Ereignis', async () => {
        await radio('Pilotgruppe erweitern').check()
        await textbox('Mehrkosten in Euro').fill('12,5')
        await expect
          .poll(async () => (await latestOf('komponente-2'))?.view.branches.active.values?.answers?.values)
          .toEqual({ decision: 'pilot', cost: '12,5' })
        expect(await eventsOf('komponente-2')).toEqual([])
      })

      await test.step('Neustart, die Frage wieder öffnen: Werte wie vorher, Senden gesperrt bis zum Grund, nichts gesendet', async () => {
        await openUse(restartAndOpenProject, 'Rollout im Januar')
        await expect(radio('Pilotgruppe erweitern')).toBeChecked()
        await expect(textbox('Mehrkosten in Euro')).toHaveValue('12,5')
        await expect(send()).toBeDisabled()
        expect(await eventsOf('komponente-2')).toEqual([])
        expect((await latestOf('komponente-2')).interaction.state).toBe('pending')
      })
    })
  })
})
