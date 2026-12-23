// Job 02 „Sehen, wo ich gebraucht werde“, Use Case 9 (job.md, agent-driven-interactions/16). Der Test spielt den
// Agenten über `interactions.json` im Profil: Er legt eine Fragerunde an, liest die Antwort dort und legt danach die
// zweite an (die App liest den Speicher beim Start, darum ein Neustart dazwischen). Den Weg über den echten MCP-Prozess
// prüft grilling-agent.test.ts; Diff, Konflikt und Dopplung im Einzelnen document-adoption.test.ts.
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, page, restartApp, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  grillingRound,
  releaseSpec,
  removeDecisions,
  removeReleaseSpec,
  seedGrilling,
  seedReleaseSpec,
  useStartState
} from './ausgangslage.mjs'

const SPEC = '.scratch/release/spec.md'
const decisionsFile = join(e2eRoot, 'profile', 'interactions.json')
const options = (...labels) => labels.map(([id, label]) => ({ id, label }))

const firstRound = {
  type: 'grilling',
  title: 'Release: Zielgruppe',
  document: { path: SPEC },
  steps: [
    {
      id: 'audience',
      label: 'Zielgruppe',
      question: 'Wer erhält die erste Version?',
      options: options(['pilot', 'Pilotteam'], ['all', 'Alle Nutzer']),
      recommendedId: 'pilot'
    },
    {
      id: 'feedback',
      label: 'Rückmeldungen',
      question: 'Wie sammeln wir Probleme?',
      options: options(['inbox', 'Agent Inbox'], ['review', 'Wöchentliches Review']),
      recommendedId: 'inbox'
    }
  ]
}

const secondRound = {
  type: 'grilling',
  title: 'Release: Start',
  document: { path: SPEC },
  steps: [
    {
      id: 'rollout',
      label: 'Ausrollen',
      question: 'Wie rollen wir nach dem Pilot aus?',
      options: options(['stages', 'In Stufen'], ['once', 'Auf einmal']),
      recommendedId: 'stages'
    },
    {
      id: 'duration',
      label: 'Stufendauer',
      question: 'Wie lange dauert eine Stufe?',
      when: { step: 'rollout', equals: 'stages' },
      options: options(['week', 'Eine Woche'], ['two', 'Zwei Wochen']),
      recommendedId: 'week'
    },
    {
      id: 'day',
      label: 'Starttag',
      question: 'An welchem Tag?',
      when: { step: 'rollout', equals: 'once' },
      options: options(['monday', 'Montag'], ['friday', 'Freitag']),
      recommendedId: 'monday'
    }
  ]
}

const main = () => page().getByRole('main')
// ohne Namen: Rahmen und geführte Ansicht heißen beide „Fragerunde“; der Baustein trägt seine Prüfkennung.
const round = () => main().locator('[data-test="block-grilling"]')
const button = (name) => byRole('button', name, round())
// Präfix: Die empfohlene Option trägt „Empfehlung“ im Namen.
const radio = (name) => byRole('radio', new RegExp(`^${name}`), round())
// ohne Namen: „Weiter“ heißt bei der letzten offenen Frage „Auswahl prüfen“, je nach freigeschalteter Folgefrage.
const next = () => round().locator('[data-test="grilling-next"]')
const summary = (group) => round().locator(`[data-test="grilling-summary-${group}"]`)

/** Was der Agent im Speicher liest: die Datei im Profil. */
const stored = async () => JSON.parse(await readFile(decisionsFile, 'utf8'))
const recordOf = (file, id) => Object.values(file.environments)[0].interactions[id]
const eventsOf = async (id) => recordOf(await stored(), id)?.revisions.at(-1).interaction.events ?? []

/** Nordlicht öffnen, „Entscheidungen“, die Runde `title` wählen. */
async function openRound(restartAndOpenProject, title) {
  await restartAndOpenProject()
  await byRole('button', /^Entscheidungen/, main()).click()
  await byRole('navigation', 'Fragen', main())
    .getByRole('button', { name: new RegExp(`^${title}`) })
    .click()
  await expect(round()).toBeVisible()
}

nordlicht(({ restartAndOpenProject }) => {
  test.describe('Sehen, wo ich gebraucht werde › Eine Fragerunde abschließen und übernehmen', () => {
    useStartState()
    test.afterEach(removeReleaseSpec)
    test.afterAll(async () => {
      await removeDecisions()
      // Der Speicher hält die gelesenen Fragen bis zum Ende der App; die nächsten Fälle sollen keine sehen.
      await restartApp()
    })

    test('Zwei Runden vom Agenten bis zur Zusammenfassung; jede Runde übermittelt einmal und nur aktive Antworten', async () => {
      await test.step('Der Agent stellt Runde 1: die erste Frage ohne Vorauswahl', async () => {
        await seedGrilling({ 'runde-1': grillingRound('runde-1', firstRound) })
        await openRound(restartAndOpenProject, 'Release: Zielgruppe')
        await expect(round()).toContainText('Wer erhält die erste Version?')
        await expect(radio('Pilotteam')).not.toBeChecked()
      })

      await test.step('Empfehlung und Abweichung wählen: die Zusammenfassung trennt Annahmen und Abweichungen', async () => {
        await radio('Pilotteam').check()
        await next().click()
        await radio('Wöchentliches Review').check()
        await next().click()
        await expect(summary('assumed')).toContainText('Annahmen · 1')
        await expect(summary('assumed')).toContainText('Pilotteam')
        await expect(summary('deviated')).toContainText('Wöchentliches Review')
        await expect(summary('deviated')).toContainText('Empfehlung: Agent Inbox')
      })

      await test.step('„Senden“: Der Agent liest genau eine Antwort mit beiden Schritten', async () => {
        expect(await eventsOf('runde-1')).toEqual([])
        await byRole('button', /^Senden/, main()).click()
        await expect.poll(async () => (await eventsOf('runde-1')).map((event) => event.kind)).toEqual(['answer'])
        expect((await eventsOf('runde-1'))[0].payload).toEqual({
          answers: [
            { stepId: 'audience', optionId: 'pilot' },
            { stepId: 'feedback', optionId: 'review' }
          ]
        })
      })

      await test.step('Der Agent bestätigt Runde 1 und stellt Runde 2: die erste Frage', async () => {
        const file = await stored()
        const first = recordOf(file, 'runde-1')
        first.revisions.at(-1).interaction.acknowledged = 1
        first.outbox = []
        await writeFile(
          decisionsFile,
          JSON.stringify({
            ...file,
            environments: Object.fromEntries(
              Object.entries(file.environments).map(([path, environment]) => [
                path,
                {
                  ...environment,
                  interactions: { ...environment.interactions, 'runde-2': grillingRound('runde-2', secondRound) }
                }
              ])
            )
          })
        )
        await openRound(restartAndOpenProject, 'Release: Start')
        await expect(round()).toContainText('Wie rollen wir nach dem Pilot aus?')
      })

      await test.step('„In Stufen“: die Folgefrage erscheint lokal, mit Kommentar beantwortet', async () => {
        await radio('In Stufen').check()
        await next().click()
        await expect(round()).toContainText('Wie lange dauert eine Stufe?')
        await radio('Zwei Wochen').check()
        await button('Kommentar').click()
        await byRole('textbox', 'Kommentar zu Wie lange dauert eine Stufe?', round()).fill('Feiertage beachten')
        await button('Fertig').click()
        await next().click()
        await expect(summary('deviated')).toContainText('Feiertage beachten')
      })

      await test.step('Zurück zu „Auf einmal“: statt der Stufendauer fragt die Runde den Starttag', async () => {
        await round().locator('[data-test="grilling-show-rollout"]').click()
        await radio('Auf einmal').check()
        await next().click()
        await expect(round()).toContainText('An welchem Tag?')
        await radio('Montag').check()
        await next().click()
      })

      await test.step('Die Zusammenfassung nennt nur den aktiven Zweig, ohne Stufendauer und Kommentar', async () => {
        await expect(summary('assumed')).toContainText('Starttag')
        await expect(summary('deviated')).toContainText('Auf einmal')
        await expect(round().locator('[data-test="grilling-summary"]')).not.toContainText('Stufendauer')
        await expect(round().locator('[data-test="grilling-summary"]')).not.toContainText('Feiertage')
        expect(await eventsOf('runde-2')).toEqual([])
      })

      await test.step('„Senden“: genau eine Übermittlung, ohne den inaktiven Zweig', async () => {
        await byRole('button', /^Senden/, main()).click()
        await expect.poll(async () => (await eventsOf('runde-2')).length).toBe(1)
        const [event] = await eventsOf('runde-2')
        expect(event.payload).toEqual({
          answers: [
            { stepId: 'rollout', optionId: 'once' },
            { stepId: 'day', optionId: 'monday' }
          ]
        })
        await expect(round().locator('[data-test="grilling-summary"]')).toBeVisible()
        await expect(button('Übernahme prüfen')).toBeVisible()
      })
    })

    test('Die Übernahme zeigt den Diff; Abbrechen und eine geänderte Datei schreiben nichts, Wiederholen dupliziert nicht', async () => {
      const answers = [
        { stepId: 'rollout', optionId: 'once' },
        { stepId: 'day', optionId: 'monday' }
      ]

      await test.step('Beantwortete Runde wählen: Ziel ist die Spezifikation', async () => {
        await seedReleaseSpec('# Release\n\nZiel: neue Version verteilen.\n')
        await seedGrilling({ 'runde-2': grillingRound('runde-2', secondRound, answers) })
        await openRound(restartAndOpenProject, 'Release: Start')
        await expect(round().locator('[data-test="grilling-adoption"]')).toContainText(SPEC)
      })

      await test.step('„Übernahme prüfen“: der Diff zeigt den neuen Abschnitt, die Datei bleibt', async () => {
        await button('Übernahme prüfen').click()
        await expect(round()).toContainText('## Release: Start')
        await expect(round()).toContainText('- Starttag: Montag')
        expect(await readFile(releaseSpec, 'utf8')).toBe('# Release\n\nZiel: neue Version verteilen.\n')
      })

      await test.step('„Abbrechen“: nichts geschrieben', async () => {
        await button('Abbrechen').click()
        await expect(button('Übernehmen')).toHaveCount(0)
        expect(await readFile(releaseSpec, 'utf8')).toBe('# Release\n\nZiel: neue Version verteilen.\n')
      })

      await test.step('Datei ändert sich nach der Vorschau, „Übernehmen“: Meldung, neuer Stand, nichts geschrieben', async () => {
        await button('Übernahme prüfen').click()
        await writeFile(releaseSpec, '# Release\n\nZiel: erst intern verteilen.\n')
        await button('Übernehmen').click()
        await expect(round().getByRole('alert')).toHaveText('Datei geändert, Vorschau neu berechnet')
        await expect(round()).toContainText('Ziel: erst intern verteilen.')
        expect(await readFile(releaseSpec, 'utf8')).toBe('# Release\n\nZiel: erst intern verteilen.\n')
      })

      await test.step('„Übernehmen“: „Übernommen“, ein Abschnitt unter dem geänderten Text', async () => {
        await button('Übernehmen').click()
        await expect(round().getByRole('status')).toHaveText('Übernommen')
        const text = await readFile(releaseSpec, 'utf8')
        expect(
          text.startsWith('# Release\n\nZiel: erst intern verteilen.\n\n<!-- minimap:interaction:runde-2 -->')
        ).toBe(true)
        expect(text.match(/<!-- minimap:interaction:runde-2 -->/g)).toHaveLength(1)
      })

      await test.step('Erneut öffnen und prüfen: „Bereits übernommen“, kein zweiter Abschnitt', async () => {
        const before = await readFile(releaseSpec, 'utf8')
        await openRound(restartAndOpenProject, 'Release: Start')
        await button('Übernahme prüfen').click()
        await expect(round().getByRole('status')).toHaveText('Bereits übernommen')
        expect(await readFile(releaseSpec, 'utf8')).toBe(before)
      })
    })
  })
})
