// Job 17 „Produkte im Studio entwickeln“, Use Case „Notizen Personas zuordnen“ (job.md).
import { readFile, unlink } from 'node:fs/promises'
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import { personaFile, placePersona, useStartState } from './ausgangslage.mjs'
import { openPersonas, personaRow, research } from './personas.mjs'

const mira = '00000000-0000-4000-8000-000000000001'
const jan = '00000000-0000-4000-8000-000000000002'
/** Eine Persona in der Zuordnung der Notiz: Name und die ersten acht Zeichen der Kennung. */
const assigned = (name) => byRole('checkbox', `${name} · 00000000`, research())
const assignment = () => byRole('combobox', 'Zuordnung', research())
const note = () => byRole('button', /B-02/, research())

nordlicht(({ openProject, restartAndOpenProject }) => {
  test.describe('Produkte im Studio entwickeln › Notizen Personas zuordnen', () => {
    useStartState()

    // 1. Mira und Jan von außen anlegen, Umgebung Nordlicht öffnen, Studio, „Research“, „Personas“ → beide in der Liste.
    // 2. „Mira“ wählen, „Notiz anlegen“ → Formular mit „Zuordnung · Mira“.
    // 3. Art „Beobachtung“, Quelle „B-02“, Wortlaut, „Speichern“ → Notiz „B-02“, „Mira“ angekreuzt.
    // 4. „Jan“ ankreuzen → „Jan“ angekreuzt; Miras Datei ist Zeichen für Zeichen unverändert.
    // 5. Miras Datei von außen löschen, App neu starten, „Research“, Zuordnung „Jan“ → Notiz „B-02“ in der Liste.
    // 6. Notiz „B-02“ öffnen → „Profil fehlt“ und „Jan“ angekreuzt.
    // 7. Mira von außen als „Mira Neu“ anlegen, „Zurück“, „Research“, Notiz öffnen → „Mira Neu“ angekreuzt.
    // 8. „Mira Neu“ und „Jan“ abwählen → beide nicht angekreuzt.
    // 9. „Zurück zur Liste“, Zuordnung „Ohne Persona“ → Notiz „B-02“ in der Liste.
    test('Die lokale Notiz hängt an Personas, ohne ihre Dateien im Projekt zu ändern', async () => {
      // Zwei vollständige App-Starts.
      test.setTimeout(120_000)
      let original = ''

      await test.step('Mira und Jan von außen anlegen, Nordlicht öffnen, Personas', async () => {
        original = await placePersona(mira, 'Mira')
        await placePersona(jan, 'Jan')
        await openProject()
        await openPersonas()
        await expect(personaRow('Mira')).toBeVisible()
        await expect(personaRow('Jan')).toBeVisible()
      })

      await test.step('„Mira“ wählen, „Notiz anlegen“', async () => {
        await personaRow('Mira').click()
        await byRole('button', 'Notiz anlegen', research()).click()
        await expect(find('span=Zuordnung · Mira', research())).toBeVisible()
      })

      await test.step('Beobachtung „B-02“ eintragen, „Speichern“', async () => {
        await byRole('combobox', 'Art', research()).selectOption({ label: 'Beobachtung' })
        await byRole('textbox', 'Quelle oder Fallkürzel', research()).fill('B-02')
        await byRole('textbox', 'Wortlaut', research()).fill('Nach zwei Sekunden scannt P-02 erneut.')
        await byRole('button', 'Speichern', research()).click()
        await expect(byRole('heading', 'B-02', research())).toBeVisible()
        await expect(assigned('Mira')).toBeChecked()
      })

      await test.step('„Jan“ ankreuzen: Miras Datei bleibt unverändert', async () => {
        await assigned('Jan').click()
        await expect(assigned('Jan')).toBeChecked()
        expect(await readFile(personaFile(mira), 'utf8')).toBe(original)
      })

      await test.step('Miras Datei von außen löschen, App neu starten, Notizen von Jan zeigen', async () => {
        await unlink(personaFile(mira))
        await restartAndOpenProject()
        await sidebarTab('studio').click()
        await byRole('button', 'Research').click()
        await assignment().selectOption({ label: 'Jan · 00000000' })
        await expect(note()).toBeVisible()
      })

      await test.step('Notiz „B-02“ öffnen', async () => {
        await note().click()
        await expect(assigned('Profil fehlt')).toBeChecked()
        await expect(assigned('Jan')).toBeChecked()
      })

      await test.step('Mira von außen als „Mira Neu“ anlegen, „Zurück“, „Research“, Notiz öffnen', async () => {
        await placePersona(mira, 'Mira Neu')
        await byRole('button', 'Zurück', research()).click()
        await byRole('button', 'Research').click()
        await note().click()
        await expect(assigned('Mira Neu')).toBeChecked()
      })

      await test.step('„Mira Neu“ und „Jan“ abwählen', async () => {
        await assigned('Mira Neu').click()
        await expect(assigned('Mira Neu')).not.toBeChecked()
        await assigned('Jan').click()
        await expect(assigned('Jan')).not.toBeChecked()
      })

      await test.step('„Zurück zur Liste“, Zuordnung „Ohne Persona“', async () => {
        await byRole('button', 'Zurück zur Liste', research()).click()
        await assignment().selectOption({ label: 'Ohne Persona' })
        await expect(note()).toBeVisible()
      })
    })
  })
})
