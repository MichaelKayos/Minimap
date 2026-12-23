import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, page, Key, expect, find, inPage, innerText, keys, test } from '../../support/harness.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { showFeatures } from '../../support/shared.mjs'
import { inboxFixture, qaAgent, openInboxForMeasure as openInbox, snapshot } from '../../support/inbox-fixture.mjs'
import { agentsFile, details, scratch, ticket, useStartState } from './ausgangslage.mjs'
async function confirmParallel() {
  const question = page().getByRole('dialog').filter({ hasText: 'Einmal parallel starten' })
  const result = page()
    .getByText(/^(Nacharbeit konnte nicht gestartet werden|Nacharbeit gestartet)$/)
    .first()
  await expect(question.or(result)).toBeVisible()
  if (!(await question.isVisible())) return
  await expect(byRole('button', 'Abbrechen', question)).toBeFocused()
  await byRole('button', 'Einmal parallel starten', question).click()
}
nordlicht(({ openProject, startPage }) => {
  useStartState()
  test('öffnet aus der Prüfliste über zwei Features direkt die Abnahme und findet die Zeile wieder', async () => {
    await mkdir(join(scratch, 'beta', 'issues'), { recursive: true })
    await writeFile(join(scratch, 'beta', 'spec.md'), '# Beta\n')
    const next = join(scratch, 'beta', 'issues', '01-pruefen.md')
    await writeFile(next, '# 01: Rechnung\n\n**Status:** ready-for-human\n')
    await writeFile(ticket('02-zwei.md'), '---\nstage: verify\n---\n# 02: Zwei\n\n**Status:** ready-for-agent\n')
    await openProject()
    await showFeatures()
    await expect(byRole('button', /Alpha/, page().getByRole('main'))).toBeVisible()
    const row = byRole('button', /Beta/, page().getByRole('main'))
    await expect(row).toContainText('Rechnung', innerText)
    await row.evaluate((element) => element.focus())
    await keys(Key.Enter)
    await expect(page().getByRole('main').getByRole('heading', { level: 1 }).first()).toHaveText(/Rechnung/)
    await expect(details()).not.toBeAttached()
    await byRole('button', 'Zurück').click()
    await expect(byRole('button', /Rechnung/, page().getByRole('main'))).toBeFocused()
  })

  for (const linked of [true, false]) {
    test('stellt die Rückgabe mit Bug, Beleg und Entwurf zusammen · Chat ' + linked, async () => {
      // Kein noch beobachteter Stand der anderen Variante mit derselben Ticketnummer.
      await startPage()
      const file = linked ? '04-umfang-mit-chat.md' : '04-umfang-ohne-chat.md'
      const source = ticket(file)
      const path = '.scratch/alpha/issues/' + file
      const original = '---\nstage: verify\n---\n# 04: Umfang\n\n**Status:** ready-for-agent\n\n- [x] Farbe\n'
      await writeFile(source, original)
      await openProject()
      await showFeatures()
      await byRole('button', /Umfang/, page().getByRole('main')).click()
      await byRole('link', 'Geführt prüfen').click()
      await page()
        .getByText(/Beleg anhängen/)
        .first()
        .click()
      await byRole('textbox', 'Textbeleg').fill('Farbvergleich')
      await byRole('button', 'Text speichern').click()
      await page()
        .getByText('Dateien ablegen oder einfügen', { exact: true })
        .first()
        .evaluate((node) => {
          const transfer = new DataTransfer()
          transfer.items.add(
            new File([Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10, 1)], 'bild.png', { type: 'image/png' })
          )
          node.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer: transfer }))
        })
      await expect(page().getByRole('main')).toContainText('bild.png')
      await byRole('button', 'Bug melden').click()
      await byRole('textbox', 'Titel').fill('Kontrast')
      await byRole('textbox', 'Beobachtet').fill('Zu hell')
      await byRole('button', 'Bug anlegen und beanstanden').click()
      await expect(byRole('button', /Kontrast/, page().getByRole('main'))).toBeVisible()
      await byRole('link', 'Detailansicht').click()
      await byRole('button', /^Prüfnotizen/).click()
      await byRole('button', /^.*Prüfnotiz hinzufügen/).click()
      await byRole('textbox', 'Prüfnotiz').fill('Nur lokal')
      await byRole('button', 'Speichern').click()
      await expect(page().getByRole('main')).toContainText('Nur lokal')
      await byRole('button', /^.*Prüfnotiz hinzufügen/).click()
      await byRole('textbox', 'Prüfnotiz').fill('Mein Entwurf')
      await byRole('button', 'Zurückgeben …').click()
      // ohne Namen: Die Vorschau enthält denselben Text wie das Formular. Nur hier darf die lokale Notiz fehlen.
      const preview = find('.handoff-preview')
      for (const value of ['Kontrast', 'Farbvergleich', 'bild.png', 'Mein Entwurf'])
        await expect(preview).toContainText(value)
      await expect(preview).not.toContainText('Nur lokal')
      await byRole('button', /^(Abbrechen|Abwarten)$/, page().getByRole('dialog')).click()
      expect(await readFile(source, 'utf8')).toBe(original)
      await byRole('button', 'Zurückgeben …').click()
      await byRole('textbox', /^Nacharbeitsauftrag/).fill('Kontrast korrigieren')
      if (linked) await byRole('checkbox', 'Gesamten Inbox-Chat verknüpfen').click()
      await byRole('checkbox', /^Danach Session starten/).click()
      await byRole(
        'button',
        /^(Abnehmen|Zurückgeben|Zurückgeben und Session starten)$/,
        page().getByRole('dialog')
      ).click()
      await expect(page().getByText('Keine Session gestartet', { exact: true }).first()).toBeVisible()
      const text = await readFile(source, 'utf8')
      expect(text.includes('minimap-review:')).toBe(linked)
      expect(text).toContain('assets/04-proof-')
      expect(text).toContain('Mein Entwurf')
      expect(text).not.toContain('Nur lokal')
      const history = await inPage((value) => window.minimap.workflow.returnHistory(value), path)
      const entry = history.entries.at(-1)
      expect(entry.action.handoff.assets).toHaveLength(1)
      expect(entry.action.handoff.bugs).toHaveLength(1)
      expect(Boolean(entry.action.handoff.chat)).toBe(linked)
      expect(entry.chat.events.some((event) => event.note.text === 'Nur lokal')).toBe(true)
      if (linked) expect(text).toContain('minimap-review:' + entry.id)
    })
  }

  test('behält Prüfnotiz, Frage und Textauswahl beim Wechsel zwischen Rückgabe und Prüfchat', async () => {
    const files = inboxFixture()
    try {
      await files.profile(qaAgent, undefined, { activation: 'manual' })
      await writeFile(
        ticket('04-rueckfrage.md'),
        '---\nstage: verify\n---\n# 04: Rückfrage\n\n**Status:** ready-for-agent\n'
      )
      await openProject()
      await showFeatures()
      await byRole('button', /Rückfrage/, page().getByRole('main')).click()
      await byRole('button', /^Prüfnotizen/).click()
      await byRole('button', /^.*Prüfnotiz hinzufügen/).click()
      await byRole('textbox', 'Prüfnotiz').fill('Position prüfen')
      await byRole('button', 'Speichern').click()
      await byRole('button', 'Chat', page().getByRole('main')).click()
      // ohne Namen: Das lokale Ereignis ist ein Fokusziel ohne interaktive Rolle.
      await expect(find('.review-chat [data-event]')).toBeFocused()
      const before = (await snapshot()).threads.length
      await byRole('region', 'Chat').getByRole('combobox').selectOption({ value: qaAgent })
      await byRole('region', 'Chat').getByRole('textbox').fill('Welche Position gilt?')
      await byRole('button', /Senden/, byRole('region', 'Chat')).click()
      await expect(byRole('region', 'Chat')).toContainText('Antwort ausstehend')
      expect((await snapshot()).threads).toHaveLength(before + 1)
      await byRole('button', /Schließen|Zurück zur Entscheidung/, byRole('region', 'Chat')).click()
      await byRole('button', 'Zurückgeben …').click()
      await byRole('textbox', /^Nacharbeitsauftrag/).fill('Bitte korrigieren')
      await byRole('textbox', /^Nacharbeitsauftrag/).evaluate((area) => area.setSelectionRange(2, 5))
      await byRole('button', 'Frage öffnen', page().getByRole('dialog')).click()
      // ohne Namen: Allein das fokussierte Ereignis unterscheidet den Rücksprung von der sichtbaren Frage.
      await expect(find('.review-chat [data-event]:focus')).toContainText('Welche Position gilt?')
      await byRole('button', /Schließen|Zurück zur Entscheidung/, byRole('region', 'Chat')).click()
      await expect(byRole('textbox', /^Nacharbeitsauftrag/)).toHaveValue('Bitte korrigieren')
      await expect(byRole('textbox', /^Nacharbeitsauftrag/)).toBeFocused()
      expect(
        await byRole('textbox', /^Nacharbeitsauftrag/).evaluate((area) => [area.selectionStart, area.selectionEnd])
      ).toEqual([2, 5])
      await byRole('button', /^(Abbrechen|Abwarten)$/, page().getByRole('dialog')).click()
      await openInbox()
      await byRole('button', 'Frage öffnen', page().getByRole('main')).click()
      await expect(byRole('region', 'Chat')).toContainText('Position prüfen')
    } finally {
      await files.cleanup()
    }
  })

  test('gibt erst nach bestätigtem Schreiben zurück und startet höchstens eine neue Nacharbeit', async () => {
    const agents = await readFile(agentsFile, 'utf8')
    const body = (title) => '---\nstage: verify\n---\n# ' + title + '\n\n**Status:** ready-for-agent\n'
    const plain = ticket('04-ohne.md')
    const failed = ticket('05-fehler.md')
    // Das Wort im Ticketpfad erreicht den Fake über die eingebaute Vorlage.
    const success = ticket('06-Autopilot-Ersatz.md')
    const task = () => byRole('textbox', /^Nacharbeitsauftrag/)
    const submit = () =>
      byRole('button', /^(Abnehmen|Zurückgeben|Zurückgeben und Session starten)$/, page().getByRole('dialog'))
    const open = async (title) => {
      // Das Ergebnis ist schon sichtbar, während der Dialog die übergebenen Notizen neu einliest.
      await expect(task()).not.toBeAttached()
      await showFeatures()
      await byRole('button', new RegExp(title), page().getByRole('main')).click()
      await byRole('button', 'Zurückgeben …').click()
      await task().fill('Suche korrigieren')
    }
    try {
      await writeFile(plain, body('04: Ohne Start'))
      await writeFile(failed, body('05: Fehlversuch'))
      await writeFile(success, body('06: Nacharbeiten'))
      await openProject()
      await open('Ohne Start')
      await byRole('button', /^(Abbrechen|Abwarten)$/, page().getByRole('dialog')).click()
      expect(await readFile(plain, 'utf8')).toBe(body('04: Ohne Start'))
      await byRole('button', 'Zurückgeben …').click()
      await task().fill('Neuer Auftrag')
      await writeFile(plain, body('04: Ohne Start') + '\nNeue Zeile\n')
      await submit().click()
      await expect(page().getByRole('dialog').getByRole('alert').first()).toBeVisible()
      await expect(task()).toHaveValue('Neuer Auftrag')
      await byRole('checkbox', /^Danach Session starten/).click()
      await submit().click()
      await expect(page().getByText('Keine Session gestartet', { exact: true }).first()).toBeVisible()
      expect(await readFile(plain, 'utf8')).toContain('Neuer Auftrag')
      await open('Fehlversuch')
      await submit().click()
      // Bei bereits laufenden Sessions gilt die Freigabe nur für diesen Start.
      await confirmParallel()
      await expect(page().getByText('Nacharbeit konnte nicht gestartet werden', { exact: true }).first()).toBeVisible()
      expect(await readFile(failed, 'utf8')).toContain('stage: build')
      await open('Nacharbeiten')
      await submit().evaluate((element) => {
        element.click()
        element.click()
      })
      await confirmParallel()
      await expect(page().getByText('Nacharbeit gestartet', { exact: true }).first()).toBeVisible()
      expect(await readFile(success, 'utf8')).toContain('00000000-0000-4000-8000-000000000030')
      const started = JSON.parse(await readFile(agentsFile, 'utf8')).filter((agent) => agent.id === 'auto30')
      expect(started).toHaveLength(1)
    } finally {
      await writeFile(agentsFile, agents)
    }
  })
})
