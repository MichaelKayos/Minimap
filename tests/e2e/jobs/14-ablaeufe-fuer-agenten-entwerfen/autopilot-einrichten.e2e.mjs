// Job 14 „Abläufe für Agenten entwerfen“, Use Case 5 (job.md, workflows/76).
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import {
  activations,
  openWorkflows,
  publishedFiles,
  readWorkflow,
  useActivations,
  useStartState
} from './ausgangslage.mjs'

const publishDialog = () => byRole('dialog', 'Veröffentlichen')
const setUpDialog = () => byRole('dialog', 'Autopilot einrichten')
const ownDialog = () => byRole('dialog', 'E2E Wache')
const list = () => byRole('list', 'Autopiloten')
const row = () => byRole('button', /^E2E Wache /, list())
const templateRow = () => byRole('button', /^Umsetzen /, list())
const templateDialog = () => byRole('dialog', 'Umsetzen')
const rowSwitch = () => byRole('switch', 'E2E Wache', list())

nordlicht(({ openProject }) => {
  test.describe('Abläufe für Agenten entwerfen › Autopilot einrichten', () => {
    const { placeApproval } = useStartState()
    useActivations()

    // 1. „E2E Review“ von außen, Nordlicht öffnen, Workflows, veröffentlichen, zurück → Bibliothek.
    // 2. Reiter „Autopiloten“ → die Liste mit dem Ticket-Autopiloten.
    // 3. „Eigener Workflow“, Name, Workflow → der Dialog zeigt die Rechte, nichts ist aktiviert.
    // 4. „Einschalten“ → die Zeile wartet; Entwurf und Fassung im Projekt, eine Aktivierung im Profil.
    // 5. Schalter aus → „aus“, keine Aktivierung.
    // 6. Schalter an → Dialog mit den Rechten, „Einschalten“ → „wartet“, eine Aktivierung.
    // 7. „Entfernen“ → die Zeile ist weg, keine Aktivierung, der Entwurf ist archiviert.
    test('Ein eigener Autopilot ist eingeschaltet, geht aus und wieder an und ist nach dem Entfernen archiviert', async () => {
      await test.step('„E2E Review“ veröffentlichen', async () => {
        await placeApproval()
        await openProject()
        await openWorkflows()
        await byRole('button', /^E2E Review Entwurf/).click()
        await byRole('button', 'Veröffentlichen').click()
        await byRole('button', 'Veröffentlichen', publishDialog()).click()
        await expect(publishDialog()).not.toBeAttached()
        await byRole('button', 'Zurück zu Workflows').click()
        await expect(byRole('button', /^E2E Review Veröffentlicht/)).toBeVisible()
      })

      await test.step('Reiter „Autopiloten“ → der Ticket-Autopilot steht in der Liste', async () => {
        await byRole('button', 'Autopiloten', find('main')).click()
        await expect(list()).toContainText('Ticket-Autopilot')
      })

      await test.step('Eigener Workflow: Name und Workflow → der Dialog zeigt die Rechte, nichts ist aktiviert', async () => {
        await byRole('button', 'Eigener Workflow').click()
        await byRole('textbox', 'Name', setUpDialog()).fill('E2E Wache')
        await byRole('combobox', 'Workflow', setUpDialog()).selectOption({ label: 'E2E Review' })
        await expect(setUpDialog()).toContainText('Dich um eine Entscheidung bitten')
        expect(await activations()).toEqual([])
      })

      await test.step('„Einschalten“ → die Zeile wartet, Entwurf und Fassung liegen im Projekt', async () => {
        await byRole('button', 'Einschalten', setUpDialog()).click()
        await expect(setUpDialog()).not.toBeAttached()
        await expect(row()).toContainText('wartet')
        expect(await readWorkflow('E2E Wache.bpmn')).toContain('ticket.moved')
        expect(await publishedFiles()).toHaveLength(2)
        expect((await activations()).map(({ status }) => status)).toEqual(['active'])
      })

      await test.step('Schalter aus → „aus“, keine Aktivierung', async () => {
        await rowSwitch().click()
        await expect(row()).toContainText('aus')
        await expect(rowSwitch()).toHaveAttribute('aria-checked', 'false')
        expect(await activations()).toEqual([])
      })

      await test.step('Schalter an → der Dialog zeigt die Rechte, „Einschalten“ aktiviert wieder', async () => {
        await rowSwitch().click()
        await expect(ownDialog()).toContainText('Dich um eine Entscheidung bitten')
        await byRole('button', 'Einschalten', ownDialog()).click()
        await expect(ownDialog()).not.toBeAttached()
        await expect(row()).toContainText('wartet')
        expect(await activations()).toHaveLength(1)
      })

      await test.step('„Entfernen“ → die Zeile ist weg, der Entwurf ist archiviert', async () => {
        await row().click()
        await byRole('button', 'Entfernen', ownDialog()).click()
        await expect(row()).not.toBeAttached()
        expect(await activations()).toEqual([])
        expect(await readWorkflow('E2E Wache.bpmn')).toContain('archived')
      })
    })

    // 1. Nordlicht ohne Abläufe öffnen, Workflows, Reiter „Autopiloten“ → die Vorlage „Umsetzen“ steht da.
    // 2. „Umsetzen einrichten“ → der Dialog zeigt Bedingungen und Rechte, nichts ist aktiviert.
    // 3. „Einschalten“ → die Zeile wartet; Entwurf und Fassung im Projekt, eine Aktivierung im Profil.
    // 4. „Entfernen“ → die Zeile ist weg, keine Aktivierung, der Entwurf ist archiviert.
    test('Aus dem leeren Zustand ist eine Vorlage mit zwei Klicks eingeschaltet', async () => {
      await test.step('Reiter „Autopiloten“ ohne Abläufe → die Vorlage steht da', async () => {
        await openProject()
        await openWorkflows()
        await byRole('button', 'Autopiloten', find('main')).click()
        await expect(byRole('button', 'Umsetzen einrichten')).toBeVisible()
        await expect(templateRow()).not.toBeAttached()
        expect(await publishedFiles()).toEqual([])
      })

      await test.step('„Umsetzen einrichten“ → Bedingungen und Rechte, nichts ist aktiviert', async () => {
        await byRole('button', 'Umsetzen einrichten').click()
        await expect(setUpDialog()).toContainText('CI grün')
        await expect(setUpDialog()).toContainText('Auf GitHub mit deinem Login schreiben')
        await expect(byRole('button', 'Einschalten', setUpDialog())).toBeEnabled()
        expect(await activations()).toEqual([])
      })

      await test.step('„Einschalten“ → die Zeile wartet, Entwurf und Fassung liegen im Projekt', async () => {
        await byRole('button', 'Einschalten', setUpDialog()).click()
        await expect(setUpDialog()).not.toBeAttached()
        await expect(templateRow()).toContainText('wartet')
        expect(await readWorkflow('Umsetzen.bpmn')).toContain('pull-requests.label-added')
        expect(await publishedFiles()).toHaveLength(1)
        expect((await activations()).map(({ status }) => status)).toEqual(['active'])
      })

      await test.step('„Entfernen“ → die Zeile ist weg, der Entwurf ist archiviert', async () => {
        await templateRow().click()
        await byRole('button', 'Entfernen', templateDialog()).click()
        await expect(templateRow()).not.toBeAttached()
        expect(await activations()).toEqual([])
        expect(await readWorkflow('Umsetzen.bpmn')).toContain('archived')
      })
    })
  })
})
