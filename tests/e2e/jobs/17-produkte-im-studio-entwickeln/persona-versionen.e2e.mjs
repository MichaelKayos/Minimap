// Job 17 „Produkte im Studio entwickeln“, Use Case „Persona-Versionen vergleichen und wieder aufgreifen“ (job.md).
import { readFile } from 'node:fs/promises'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { personaFile, placePersona, useStartState } from './ausgangslage.mjs'
import { openPersonas, personaRow, research } from './personas.mjs'

const id = '00000000-0000-4000-8000-000000000008'
const field = (name) => byRole('textbox', name, research())
const publish = () => byRole('button', 'Version freigeben', research())
const saved = async () => readFile(personaFile(id), 'utf8')

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Produkte im Studio entwickeln › Persona-Versionen vergleichen und wieder aufgreifen', () => {
    useStartState()

    // 1. Mira von außen im ersten Format anlegen, Umgebung Nordlicht öffnen, Personas, „Mira“ wählen → Profil „Mira“.
    // 2. „Bearbeiten“, Ziel „Buchen“, Annahme, Vertrauensgrad „Mittel“, Entscheidungsgrund → „Version freigeben“; die Datei ist unverändert.
    // 3. „Version freigeben“ → „Aktiv · v2 · Mittel“.
    // 4. „Versionen vergleichen“, „Als Entwurf aufgreifen · v1“ → Ziel „Zählen“ im Formular; die Datei bleibt bei v2.
    // 5. Entscheidungsgrund „Ausgangslage“, „Version freigeben“ → „Aktiv · v3“.
    // 6. App neu starten, Personas, „Mira“ → „Entscheidungsgrund · Ausgangslage“.
    // 7. Die Datei → v1 und v2 unverändert, v3 stammt von dieser Persona ab.
    test('Eine frühere Version kommt als neue Version zurück, und der Verlauf davor bleibt', async () => {
      // Zwei vollständige App-Starts.
      test.setTimeout(120_000)
      let original = ''
      let second

      await test.step('Mira von außen anlegen, Nordlicht öffnen, Personas, „Mira“ wählen', async () => {
        original = await placePersona(id, 'Mira')
        await openProject()
        await openPersonas()
        await personaRow('Mira').click()
        await expect(byRole('heading', 'Mira', research())).toBeVisible()
      })

      await test.step('„Bearbeiten“, Ziel, Annahme, Vertrauensgrad und Grund eintragen', async () => {
        await byRole('button', 'Bearbeiten', research()).click()
        await field('Ziel').fill('Buchen')
        await field('Annahme').fill('Ton fehlt')
        await byRole('combobox', 'Vertrauensgrad', research()).selectOption({ label: 'Mittel' })
        await field('Entscheidungsgrund').fill('Rückmeldung')
        await expect(publish()).toBeEnabled()
        expect(await saved()).toBe(original)
      })

      await test.step('„Version freigeben“', async () => {
        await publish().click()
        await expect(find('strong=Aktiv · v2 · Mittel', research())).toBeVisible()
        second = JSON.parse(await saved())
      })

      await test.step('„Versionen vergleichen“, „Als Entwurf aufgreifen · v1“', async () => {
        await find('summary=Versionen vergleichen', research()).click()
        await byRole('button', 'Als Entwurf aufgreifen · v1', research()).click()
        await expect(field('Ziel')).toHaveValue('Zählen')
        expect(JSON.parse(await saved())).toEqual(second)
      })

      await test.step('Entscheidungsgrund „Ausgangslage“, „Version freigeben“', async () => {
        await field('Entscheidungsgrund').fill('Ausgangslage')
        await publish().click()
        await expect(find('strong*=Aktiv · v3', research())).toBeVisible()
      })

      await test.step('App neu starten, Personas, „Mira“', async () => {
        await restartAndOpenProject()
        await openPersonas()
        await personaRow('Mira').click()
        await expect(find('p=Entscheidungsgrund · Ausgangslage', research())).toBeVisible()
      })

      await test.step('Die Datei hält v1 und v2 unverändert und v3 mit Herkunft', async () => {
        const third = JSON.parse(await saved())
        expect(third.history.slice(0, 2)).toEqual(second.history)
        expect(third.history[2].origin).toBe(id)
      })
    })
  })
})
