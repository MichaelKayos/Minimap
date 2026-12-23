// Job 14 „Abläufe für Agenten entwerfen“, Use Case 3 (job.md, workflows/32).
import { expect, byRole, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { openWorkflows, readSkill, useStartState } from './ausgangslage.mjs'

const publishDialog = () => byRole('dialog', 'Veröffentlichen')
const menuDialog = () => byRole('dialog', 'E2E Review')
const skillDialog = (title) => byRole('dialog', title)
const more = (version) => byRole('button', 'Weitere Aktionen · E2E Review · ' + version)
const card = (version) => byRole('button', new RegExp('^E2E Review Veröffentlicht · ' + version))
const claudeTarget = (dialog) => byRole('checkbox', '.claude/skills/e2e-review/', dialog)
const agentsTarget = (dialog) => byRole('checkbox', '.agents/skills/e2e-review/', dialog)

/** Veröffentlicht den Entwurf aus der Bibliothek in der vorgeschlagenen Fassung und kehrt zur Bibliothek zurück. */
async function publish(version) {
  await byRole('button', /^E2E Review Entwurf/).click()
  await byRole('button', 'Veröffentlichen').click()
  await expect(byRole('textbox', 'Zielfassung', publishDialog())).toHaveValue(version)
  await byRole('button', 'Veröffentlichen', publishDialog()).click()
  await expect(publishDialog()).not.toBeAttached()
  await byRole('button', 'Zurück zu Workflows').click()
  await expect(card(version)).toBeVisible()
}

nordlicht(({ openProject }) => {
  test.describe('Abläufe für Agenten entwerfen › Ablauf als Skill speichern', () => {
    const { placeApproval } = useStartState()

    test('Der Skill liegt in beiden Zielen, wird nach einer neuen Fassung veraltet und nach dem Diff aktuell', async () => {
      await test.step('„E2E Review“ von außen anlegen, Nordlicht öffnen, Workflows, v1 veröffentlichen', async () => {
        await placeApproval()
        await openProject()
        await openWorkflows()
        await publish('v1')
      })

      await test.step('Menü der Fassung v1 → „Veröffentlicht · v1“ und „Als Skill speichern …“', async () => {
        await more('v1').click()
        await expect(menuDialog()).toContainText('Veröffentlicht · v1')
        await expect(byRole('button', 'Als Skill speichern …', menuDialog())).toBeVisible()
        await expect(byRole('button', 'Skill aktualisieren …', menuDialog())).not.toBeAttached()
      })

      await test.step('„Als Skill speichern …“ → Ziele, Sprache und Diff, Fokus auf der Sprache', async () => {
        await byRole('button', 'Als Skill speichern …', menuDialog()).click()
        const dialog = skillDialog('Als Skill speichern')
        await expect(byRole('button', 'Deutsch', dialog)).toBeFocused()
        await expect(dialog).toContainText('nicht eingerichtet')
        await expect(dialog).toContainText('name: "e2e-review"')
      })

      await test.step('Beide Ziele wählen, „Speichern“ → der Dialog ist zu, der Fokus zurück am Menüknopf', async () => {
        const dialog = skillDialog('Als Skill speichern')
        await claudeTarget(dialog).check()
        await agentsTarget(dialog).check()
        await byRole('button', 'Speichern', dialog).click()
        await expect(dialog).not.toBeAttached()
        await expect(more('v1')).toBeFocused()
      })

      await test.step('Die Zeile zeigt „Skill · aktuell“ ohne fehlendes Ziel, beide Ordner tragen die Fassung v1', async () => {
        await expect(card('v1')).toContainText('Skill · aktuell')
        await expect(card('v1')).not.toContainText(' von ')
        expect(await readSkill('.claude')).toContain('minimap-version: "v1"')
        expect(await readSkill('.agents')).toContain('minimap-version: "v1"')
      })

      await test.step('Eine neue Fassung v2 veröffentlichen → die Zeile der Fassung v2 zeigt „Skill · veraltet · v1“', async () => {
        await publish('v2')
        await expect(card('v2')).toContainText('Skill · veraltet · v1')
      })

      await test.step('Menü der Fassung v2 → „Skill aktualisieren …“ und „Skill entfernen …“', async () => {
        await more('v2').click()
        await expect(byRole('button', 'Skill entfernen …', menuDialog())).toBeVisible()
        await byRole('button', 'Skill aktualisieren …', menuDialog()).click()
      })

      await test.step('Der Dialog zeigt „veraltet · installiert v1“ und den Diff zur Fassung v2', async () => {
        const dialog = skillDialog('Skill aktualisieren')
        await expect(dialog).toContainText('veraltet · installiert v1')
        await expect(dialog).toContainText('minimap-version: "v2"')
        await expect(claudeTarget(dialog)).toBeChecked()
        await expect(agentsTarget(dialog)).toBeChecked()
      })

      await test.step('„Aktualisieren“ → die Zeile zeigt „Skill · aktuell“, beide Ordner tragen v2', async () => {
        const dialog = skillDialog('Skill aktualisieren')
        await byRole('button', 'Aktualisieren', dialog).click()
        await expect(dialog).not.toBeAttached()
        await expect(card('v2')).toContainText('Skill · aktuell')
        expect(await readSkill('.claude')).toContain('minimap-version: "v2"')
        expect(await readSkill('.agents')).toContain('minimap-version: "v2"')
      })
    })
  })
})
