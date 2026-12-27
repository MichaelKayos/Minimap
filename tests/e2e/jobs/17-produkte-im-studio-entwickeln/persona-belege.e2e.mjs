// Job 17 „Produkte im Studio entwickeln“, Use Case „Quellen je Persona-Version bewerten“ (job.md).
import { readFile } from 'node:fs/promises'
import { byRole, expect, find, findAll, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { personaFile, placePersona, useStartState } from './ausgangslage.mjs'
import { openPersonas, personaRow, research } from './personas.mjs'

const id = '00000000-0000-4000-8000-000000000009'
const quote = 'Mira wartet ohne Signal.'
const field = (name) => byRole('textbox', name, research())
/** Die Quelle „B-05“ unter „Lokale Quellen“: beim Bearbeiten einmal, im Vergleich je Version. */
const sources = () => findAll('summary*=B-05', research())

/** Annahme und Bewertung der Quelle eintragen und als nächste Version freigeben. */
async function release(assumption, relation) {
  await byRole('button', 'Bearbeiten', research()).click()
  await field('Annahme').fill(assumption)
  await expect(sources().first()).toBeVisible()
  await sources().first().click()
  await byRole('combobox', 'B-05', research()).selectOption({ label: relation })
  await field('Lokale Einschätzung').fill('Lokale Bewertung')
  await field('Testidee').fill('Lokaler Versuch')
  await field('Entscheidungsgrund').fill('Präzisiert')
  await byRole('button', 'Version freigeben', research()).click()
}

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Produkte im Studio entwickeln › Quellen je Persona-Version bewerten', () => {
    useStartState()

    // 1. Mira von außen anlegen, Umgebung Nordlicht öffnen, Personas, „Mira“ wählen → „Notiz anlegen“.
    // 2. „Notiz anlegen“, Beobachtung „B-05“ mit Wortlaut, „Speichern“ → Notiz „B-05“ mit dem Wortlaut.
    // 3. „Personas“, „Mira“ → Profil „Mira“ mit „Bearbeiten“.
    // 4. „Bearbeiten“, Annahme, „B-05“ unter „Lokale Quellen“ als „Widerspricht“, Einschätzung, Testidee, Grund,
    //    „Version freigeben“ → „Aktiv · v2“.
    // 5. „Bearbeiten“, dasselbe mit „Kontext“, „Version freigeben“ → „Aktiv · v3“.
    // 6. App neu starten, Personas, „Mira“, „Versionen vergleichen“ → „B-05“ je Version, „Widerspricht“ und „Kontext“.
    // 7. Die Quellen im Vergleich aufklappen → der Wortlaut in beiden Versionen.
    // 8. Miras Datei → ohne Quelle, Wortlaut, Einschätzung, Testidee und Bezug.
    test('Bewertete Quellen bleiben je Version lokal, die geteilte Persona-Datei nennt sie nicht', async () => {
      // Zwei vollständige App-Starts.
      test.setTimeout(120_000)

      await test.step('Mira von außen anlegen, Nordlicht öffnen, Personas, „Mira“ wählen', async () => {
        await placePersona(id, 'Mira')
        await openProject()
        await openPersonas()
        await personaRow('Mira').click()
        await expect(byRole('button', 'Notiz anlegen', research())).toBeVisible()
      })

      await test.step('„Notiz anlegen“, Beobachtung „B-05“ eintragen, „Speichern“', async () => {
        await byRole('button', 'Notiz anlegen', research()).click()
        await byRole('combobox', 'Art', research()).selectOption({ label: 'Beobachtung' })
        await byRole('textbox', 'Quelle oder Fallkürzel', research()).fill('B-05')
        await byRole('textbox', 'Wortlaut', research()).fill(quote)
        await byRole('button', 'Speichern', research()).click()
        await expect(byRole('heading', 'B-05', research())).toBeVisible()
        await expect(find(`p=${quote}`, research())).toBeVisible()
      })

      await test.step('„Personas“, „Mira“', async () => {
        await byRole('button', 'Personas', research()).click()
        await personaRow('Mira').click()
        await expect(byRole('heading', 'Mira', research())).toBeVisible()
        await expect(byRole('button', 'Bearbeiten', research())).toBeVisible()
      })

      await test.step('„B-05“ als „Widerspricht“ bewerten, „Version freigeben“', async () => {
        await release('Braucht ein Signal', 'Widerspricht')
        await expect(find('strong*=Aktiv · v2', research())).toBeVisible()
      })

      await test.step('„B-05“ als „Kontext“ bewerten, „Version freigeben“', async () => {
        await release('Braucht bei Lärm ein Signal', 'Kontext')
        await expect(find('strong*=Aktiv · v3', research())).toBeVisible()
      })

      await test.step('App neu starten, Personas, „Mira“, „Versionen vergleichen“', async () => {
        await restartAndOpenProject()
        await openPersonas()
        await personaRow('Mira').click()
        await find('summary=Versionen vergleichen', research()).click()
        await expect(sources()).toHaveCount(3)
        await expect(sources().nth(1)).toContainText('Widerspricht')
        await expect(sources().nth(2)).toContainText('Kontext')
      })

      await test.step('Die Quellen im Vergleich aufklappen', async () => {
        for (const n of [1, 2]) {
          await sources().nth(n).click()
          await expect(findAll(`p=${quote}`, research()).nth(n)).toBeVisible()
        }
      })

      await test.step('Miras Datei nennt Quelle, Wortlaut und Bewertung nicht', async () => {
        const shared = await readFile(personaFile(id), 'utf8')
        for (const marker of ['B-05', quote, 'Lokale Bewertung', 'Lokaler Versuch', 'contradicts'])
          expect(shared).not.toContain(marker)
      })
    })
  })
})
