// Job 17 „Produkte im Studio entwickeln“, Use Case „Persona anlegen und bearbeiten“ (job.md).
import { readdir, readFile } from 'node:fs/promises'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { personaFile, personaFolder, useStartState } from './ausgangslage.mjs'
import { openPersonas, personaRow, research } from './personas.mjs'

const field = (name) => byRole('textbox', name, research())

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Produkte im Studio entwickeln › Persona anlegen und bearbeiten', () => {
    useStartState()

    // 1. Umgebung Nordlicht öffnen, Studio, „Research“, „Personas“ → „Noch keine Personas“.
    // 2. „Persona anlegen“, Name, Rolle, Ziel und Arbeitsbedingungen ausfüllen, „Speichern“ → Profil „Mira“ mit „Bearbeiten“.
    // 3. `.minimap/studio/personas/` → genau eine Datei, Name „Mira“.
    // 4. App neu starten, Nordlicht öffnen, Personas → „Mira“ in der Liste.
    // 5. „Mira“ wählen, „Bearbeiten“ → Name „Mira“ im Formular, „Version freigeben“.
    // 6. Name „Jan“, Entscheidungsgrund „Korrektur“, „Version freigeben“ → Profil „Jan“, „Aktiv · v2“.
    // 7. Die Datei → `schema: 2` mit dem Verlauf Mira, dann Jan mit „Korrektur“.
    test('Die Persona liegt als Datei im Projekt und behält nach dem Neustart jede Version', async () => {
      // Zwei vollständige App-Starts.
      test.setTimeout(120_000)
      let file = ''

      await test.step('Umgebung Nordlicht öffnen, Studio, „Research“, „Personas“', async () => {
        await openProject()
        await openPersonas()
        await expect(find('p=Noch keine Personas', research())).toBeVisible()
      })

      await test.step('„Persona anlegen“, Felder ausfüllen, „Speichern“', async () => {
        await byRole('button', 'Persona anlegen', research()).click()
        await field('Name').fill('Mira')
        await field('Rolle').fill('Lager')
        await field('Ziel').fill('Zählen')
        await field('Arbeitsbedingungen').fill('Lärm')
        await byRole('button', 'Speichern', research()).click()
        await expect(byRole('heading', 'Mira', research())).toBeVisible()
        await expect(byRole('button', 'Bearbeiten', research())).toBeVisible()
      })

      await test.step('Die Persona liegt als Datei im Projekt', async () => {
        const names = await readdir(personaFolder)
        expect(names).toHaveLength(1)
        file = personaFile((names[0] ?? '').replace(/\.json$/, ''))
        expect(JSON.parse(await readFile(file, 'utf8')).name).toBe('Mira')
      })

      await test.step('App neu starten, Nordlicht öffnen, Personas', async () => {
        await restartAndOpenProject()
        await openPersonas()
        await expect(personaRow('Mira')).toBeVisible()
      })

      await test.step('„Mira“ wählen, „Bearbeiten“', async () => {
        await personaRow('Mira').click()
        await byRole('button', 'Bearbeiten', research()).click()
        await expect(field('Name')).toHaveValue('Mira')
        await expect(byRole('button', 'Version freigeben', research())).toBeVisible()
      })

      await test.step('Name „Jan“, Entscheidungsgrund „Korrektur“, „Version freigeben“', async () => {
        await field('Name').fill('Jan')
        await field('Entscheidungsgrund').fill('Korrektur')
        await byRole('button', 'Version freigeben', research()).click()
        await expect(byRole('heading', 'Jan', research())).toBeVisible()
        await expect(find('strong*=Aktiv · v2', research())).toBeVisible()
      })

      await test.step('Die Datei hält beide Versionen mit Entscheidungsgrund', async () => {
        expect(JSON.parse(await readFile(file, 'utf8'))).toMatchObject({
          schema: 2,
          history: [{ profile: { name: 'Mira' } }, { profile: { name: 'Jan' }, rationale: 'Korrektur' }]
        })
      })
    })
  })
})
