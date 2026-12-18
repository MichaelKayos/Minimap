// Job 14 „Abläufe für Agenten entwerfen“, Use Case 1 (job.md).
import { expect, byRole, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { canvas, inspector, openWorkflows, palette, readWorkflow, useStartState } from './ausgangslage.mjs'

const file = 'E2E-Revision.bpmn'
/** Ein Sequenzfluss im Diagramm, benannt nach Quelle und Ziel; als SVG-Pfad mal ohne Fläche, darum nur angehängt. */
const flow = (between) => byRole('button', `Sequenzfluss · ${between}`, canvas())
const newDialog = () => byRole('dialog', 'Neuer Workflow')

/** Hängt hinter dem gewählten Element eines aus der Palette an. */
async function append(kind) {
  await byRole('button', 'Element anfügen', inspector()).click()
  await byRole('button', kind, palette()).click()
}

/** Die gewählte Aufgabe schließt erst mit einer Bestätigung ab. */
async function needsConfirmation() {
  await find('summary=Konfiguration', inspector()).click()
  await byRole('checkbox', 'Bestätigung', inspector()).check()
  await expect(byRole('checkbox', 'Bestätigung', inspector())).toBeChecked()
}

nordlicht(({ openProject }) => {
  test.describe('Abläufe für Agenten entwerfen › Ablauf entwerfen und durchspielen', () => {
    useStartState()

    test('Der neue Ablauf liegt als BPMN im Projekt, und die Simulation lässt die Datei unverändert', async () => {
      let saved = ''

      await test.step('Umgebung Nordlicht öffnen, Workflows im Ribbon, „Neuer Workflow“', async () => {
        await openProject()
        await openWorkflows()
        await byRole('button', 'Neuer Workflow', find('main')).click()
        await expect(newDialog()).toBeVisible()
      })

      await test.step('Name „E2E-Revision“, „Entwurf anlegen“', async () => {
        await byRole('textbox', /^Name/, newDialog()).fill('E2E-Revision')
        await byRole('button', 'Entwurf anlegen', newDialog()).click()
        await expect(byRole('heading', 'E2E-Revision')).toBeVisible()
      })

      await test.step('„Start“ aus der Palette', async () => {
        await byRole('button', 'Start', palette()).click()
        await expect(byRole('button', 'Element anfügen', inspector())).toBeVisible()
      })

      await test.step('Prompt anfügen, Abschluss „Bestätigung“', async () => {
        await append('Prompt')
        await expect(flow('Start · Prompt')).toBeAttached()
        await needsConfirmation()
      })

      await test.step('Aufgabe für einen Menschen anfügen, Abschluss „Bestätigung“', async () => {
        await append('Mensch')
        await expect(flow('Prompt · Mensch')).toBeAttached()
        await needsConfirmation()
      })

      await test.step('Ende anfügen', async () => {
        await append('Ende')
        await expect(flow('Mensch · Ende')).toBeAttached()
      })

      await test.step('Speichern', async () => {
        await byRole('button', 'Speichern').click()
        await expect(byRole('button', 'Speichern')).toBeDisabled()
        await expect(byRole('button', 'Veröffentlichen')).toBeEnabled()
      })

      await test.step('Der Ablauf liegt als BPMN in .minimap/workflows', async () => {
        saved = await readWorkflow(file)
        expect(saved).toMatch(/<bpmn:startEvent /)
        expect(saved).toMatch(/<bpmn:serviceTask [^>]*completion&quot;:&quot;confirmation[^>]*mm:kind="prompt"/)
        expect(saved).toMatch(/<bpmn:userTask [^>]*completion&quot;:&quot;confirmation/)
        expect(saved).toMatch(/<bpmn:endEvent /)
        expect(saved.match(/<bpmn:sequenceFlow /g)).toHaveLength(3)
      })

      await test.step('Simulieren', async () => {
        await byRole('button', 'Simulieren').click()
        await expect(byRole('button', 'Prompt · Läuft', inspector())).toBeVisible()
      })

      await test.step('Einen Schritt weiter', async () => {
        await byRole('button', 'Schritt').click()
        await expect(byRole('button', 'Mensch · Läuft', inspector())).toBeVisible()
      })

      await test.step('Den Prompt überarbeiten', async () => {
        await byRole('button', 'Überarbeiten · Prompt', inspector()).click()
        await expect(inspector()).toContainText('Revision 1')
        await expect(byRole('button', 'Prompt · Läuft', inspector())).toBeVisible()
      })

      await test.step('Zurück in den Entwurf: Die Datei ist unverändert', async () => {
        await byRole('button', 'Entwurf').click()
        await expect(byRole('button', 'Entwurf')).toHaveAttribute('aria-pressed', 'true')
        expect(await readWorkflow(file)).toBe(saved)
      })
    })
  })
})
