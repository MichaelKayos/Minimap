// Job 17, Use Case 12. Das Beispiel bleibt lokal im Testprojekt Nordlicht.
import { byRole, expect, find, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { sidebarTab } from '../../support/shared.mjs'
import { useStartState } from './ausgangslage.mjs'

nordlicht(({ openProject }) => {
  test.describe('Produkte im Studio entwickeln › Markierungsregel prüfen', () => {
    useStartState()
    // 1. Vom Studio zu den Regeln wechseln und eine Tabellenkopie anlegen.
    // 2. Die erste Bedingung ändern und zwei eigene Eingaben mit der Ausgangsregel vergleichen.
    // 3. Speichern und neu öffnen. Die Bedingung bleibt erhalten, die Probe beginnt wieder mit den Vorgaben.
    test('Eigene Werte prüfen und nur die geänderte Regel speichern', async () => {
      await test.step('Studio in Nordlicht öffnen', async () => {
        await openProject()
        await sidebarTab('studio').click()
      })
      const rules = byRole('button', 'Regeln')
      const product = byRole('button', 'Produktmodell')
      const draft = find('summary=Reihenfolge und Bedingungen erproben')
      const outcome = find('output*=Ausgangsregel')
      await test.step('Tabellenkopie in Nordlicht anlegen', async () => {
        await product.click()
        await rules.click()
        await draft.click()
        await byRole('button', 'Tabellenkopie anlegen').click()
        await expect(outcome).toContainText('Entwurf · Zugeordnet')
      })
      await test.step('Grenze und Testwerte ändern', async () => {
        await byRole('combobox', 'Vergleich').selectOption('gte')
        await expect(outcome).toContainText('Entwurf · Ziel fehlt')
        await byRole('checkbox', 'Nur ein Treffer').check()
        await byRole('spinbutton', 'Bester Treffer').fill('40')
        await expect(outcome).toContainText('Ausgangsregel · Ziel fehlt')
        await expect(outcome).toContainText('Entwurf · Vorschlag')
      })
      await test.step('Nach dem Öffnen gilt die geänderte Zeile für die ursprünglichen Testwerte', async () => {
        await byRole('button', 'Änderungen speichern').click()
        await expect(find('span=Gespeichert · Fassung 1')).toBeVisible()
        await byRole('button', '← Zurück zum Studio').click()
        await product.click()
        await rules.click()
        await draft.click()
        await expect(outcome).toContainText('Entwurf · Ziel fehlt')
        await expect(byRole('spinbutton', 'Bester Treffer')).toHaveValue('95')
        await expect(byRole('checkbox', 'Nur ein Treffer')).not.toBeChecked()
        await draft.click()
      })
      await test.step('Gespeicherte Werte mit einer anderen Abstandsgrenze prüfen', async () => {
        await byRole('button', 'Kopie anlegen').click()
        const gap = byRole('spinbutton', 'Mindestabstand')
        await gap.fill('32')
        await find('summary=Wie kommt die Entscheidung zustande?').click()
        await find('summary=Entscheidung wiederholen').click()
        await byRole('button', 'Prüfspur festhalten').click()
        await gap.fill('30')
        await byRole('button', 'Gespeicherte Eingaben prüfen').click()
        await expect(find('strong=Gespeicherte Entscheidung bestätigt · Mehrdeutig')).toBeVisible()
        await expect(find('strong=Gewählte Regel · Zugeordnet')).toBeVisible()
        await gap.fill('32')
        await expect(find('strong=Gewählte Regel · Mehrdeutig')).toBeVisible()
      })
    })
  })
})
