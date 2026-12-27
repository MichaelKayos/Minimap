import { expect, find, inPage, switchTo, test, waitUntil } from '../../support/harness.mjs'
import { host } from '../../support/driver.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { shotTo } from '../../support/shared.mjs'
import {
  inboxFixture,
  owner,
  qaAgent,
  openInboxForMeasure,
  deliverySnapshot,
  showInbox
} from '../../support/inbox-fixture.mjs'

const review = 'agent:inbox-ansicht-review'
const build = 'agent:inbox-ansicht-build'
const architecture = 'agent:inbox-ansicht-architektur'
const tab = (name) => find(`[data-inbox-tab="${name}"]`)

async function example(files) {
  await files.profile(review, [owner], {
    name: 'Prüfer',
    description: 'Prüft Änderungen auf Risiken und Tests.',
    activation: 'manual'
  })
  await files.profile(architecture, [owner], {
    name: 'Architekt',
    description: 'Plant die Umsetzung.',
    activation: 'manual'
  })
  await files.profile(build, [owner], {
    schema_version: 2,
    provider: 'mailbox',
    activation: 'mailbox',
    capability_profile: 'read-only',
    name: 'Build',
    description: 'Externes Postfach'
  })
  const participants = [owner, review, build, architecture]
  const decision = await files.thread('Review: Knopf und Dialog „Autopilot“', { participants })
  const questionId = await files.message(decision, 'Welche Farbe bekommt **angehalten** auf dem Knopf „Autopilot“?', {
    from: review,
    to: [owner],
    kind: 'decision_request',
    question: {
      reason: 'Amber ist für Fragen an Menschen reserviert.',
      impact: 'Die Abnahme wartet auf die Entscheidung.',
      options: ['Rot wie andere Fehler', 'Nur das Zustandswort']
    },
    references: [{ kind: 'ticket', path: '.scratch/always-on-agents/issues/08-dialog.md' }]
  })
  const task = await files.thread('Übergabe unter Windows', { participants })
  for (const [title, body] of [
    ['Worktree vorbereiten', 'Die Vorschau öffnet jetzt auch große Protokolle.'],
    ['Kosten pro Feature', 'Die Zuordnung ist vollständig.'],
    ['Verlauf im Terminal', 'Die letzten 80 Zeilen bleiben nach dem Wechsel erhalten.']
  ]) {
    const thread = await files.thread(title, { participants })
    await files.message(thread, body, { from: architecture, to: [owner], kind: 'status', expects_response: false })
  }
  return { task, questionId }
}

async function shot(name, width) {
  const directory = process.env.MINIMAP_E2E_ARTIFACTS
  if (!directory) throw new Error('Das Verzeichnis für die Prüfbilder fehlt.')
  await shotTo(directory, 'inbox-' + name + '-' + width, width, 900)
  await host.viewport.set(width, 900)
}

async function desktop(width, questionId) {
  await host.viewport.set(width, 900)
  await tab('messages').click()
  const list = find('.chat-list')
  if (!(await list.isVisible())) await find('.conversation .back').click()
  await find('button*=Alle', find('.filter-options')).click()
  await find('.chat-item*=Knopf und Dialog').click()
  await expect(find(`[data-inbox-message="${questionId}"] .inbox-question`)).toBeVisible()
  await shot('nachrichten', width)
  await find('.inbox [data-inbox-create]').click()
  await expect(find('.new-inbox-chat textarea')).toBeFocused()
  await shot('neu', width)
  await find('.new-inbox-chat textarea').press('Escape')
  await expect(find('.new-inbox-chat')).not.toBeVisible()
  await tab('jobs').click()
  await expect(find('.jobs tbody tr')).toBeVisible()
  await shot('auftraege', width)
  await tab('agents').click()
  await expect(find('.agent-directory tbody tr')).toBeVisible()
  await shot('agenten', width)
  await find('.inbox [data-inbox-create]').click()
  await expect(find('.profile-dialog [name=agent-name]')).toBeFocused()
  await shot('profil', width)
  await find('.profile-dialog [name=agent-name]').press('Escape')
  await expect(find('.profile-dialog')).not.toBeVisible()
  // Der Reiter „Einstellungen“ öffnet die Seite Einstellungen bei Inbox › Nachrichten (app-rahmen/87).
  await tab('settings').click()
  await expect(find('.settings-page[data-section="inbox-messages"] [data-setting="density"]')).toBeVisible()
  await shot('einstellungen', width)
  await showInbox()
}

nordlicht(({ openProject }) => {
  test('zeigt Inbox-Oberflächen auf Deutsch und Englisch bei vier Fensterbreiten', async () => {
    test.setTimeout(180000)
    const files = inboxFixture()
    try {
      const { task, questionId } = await example(files)
      const projectWindow = await openProject()
      await openInboxForMeasure()
      // Die manuelle Aktivierung liefert eine sichtbare Zustellung ohne Modellaufruf.
      const job = await files.message(task, 'Bitte prüfe die Änderungen unter Windows.', { to: [review] })
      await waitUntil(async () => (await deliverySnapshot()).deliveries.some((row) => row.messageId === job), {
        timeout: 30000
      })
      for (const width of [1280, 1030]) await desktop(width, questionId)
      await host.language.unset()
      try {
        await host.menu.chooseRadio('English')
        await switchTo(projectWindow)
        await waitUntil(async () => (await inPage(() => document.documentElement.lang)) === 'en')
        for (const width of [700, 390]) {
          await host.viewport.set(width, 900)
          await tab('messages').click()
          if (!(await find('.chat-list').isVisible())) await find('.conversation .back').click()
          await expect(find('.chat-list')).toBeVisible()
          await shot('en-list', width)
          await find('.chat-item*=Knopf und Dialog').click()
          await expect(find('.inbox-question')).toBeVisible()
          await shot('en-decision', width)
          await find('.conversation .back').click()
          await find('.view-options').click()
          await expect(find('.inbox-options-dialog')).toBeVisible()
          await shot('en-view', width)
          await find('.view-done').click()
        }
      } finally {
        await host.menu.chooseRadio('Deutsch').catch(() => undefined)
        await host.language.set('de')
      }
    } finally {
      await host.viewport.clear()
      await files.cleanup()
    }
  })
  navigationTests(openProject)
})

async function navigationExample(files, width) {
  const title = 'Direktziel ' + width
  const thread = await files.thread(title)
  const passive = { kind: 'status', expects_response: false }
  const context = Array.from({ length: 36 }, (_, index) => 'Absatz ' + (index + 1)).join('\n\n')
  await files.message(thread, context, passive)
  const question = await files.message(thread, 'Welche Fassung gilt?', { kind: 'question', from: qaAgent, to: [owner] })
  await files.message(thread, 'Nachtrag', passive)
  const history = await files.thread('Verlauf ' + width)
  await files.message(history, context, passive)
  // Auch bei zweizeiligen Einträgen muss die Liste tatsächlich scrollen.
  for (let index = 0; index < 18; index++) {
    const extra = await files.thread('Notiz ' + (index + 1))
    await files.message(extra, 'Zwischenstand', passive)
  }
  return { title, question, history }
}

// Die Dichte über „Ansicht und Filter“; die Seite Einstellungen hat dieselbe Zeile (app-rahmen/87).
async function changeDensity(mode) {
  await find('.view-options').click()
  const button = find('.inbox-options-dialog [data-density="' + mode + '"]')
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await find('.view-done').click()
  await expect(find('.inbox-options-dialog')).not.toBeVisible()
}

async function restorePosition(selector, offset, threadId = '') {
  const pane = find(selector)
  await expect(pane).toBeVisible()
  await inPage(
    async ({ selector, offset }) => {
      // Erst nach dem Einblenden hat auch die einspaltige Ansicht ihr Scrollziel erreicht.
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const element = document.querySelector(selector)
      if (element) element.scrollTop = offset
    },
    { selector, offset }
  )
  const position = () => inPage((selector) => document.querySelector(selector)?.scrollTop, selector)
  await expect.poll(position).toBe(offset)
  // Auf die gespeicherte Position warten, nicht auf eine feste Verzögerung.
  await expect
    .poll(() =>
      inPage(async (id) => {
        const memory = await window.minimap.inbox.viewMemory()
        return id ? memory.positions[id] : memory.preferences.listTop
      }, threadId)
    )
    .toBe(offset)
  await tab('jobs').click()
  await expect(pane).not.toBeAttached()
  await tab('messages').click()
  await expect(pane).toBeVisible()
  await expect.poll(position).toBe(offset)
}

function navigationTests(openProject) {
  for (const width of [1280, 1030, 700, 390]) {
    test('prüft Inbox-Navigation bei ' + width + ' Pixeln', async () => {
      const files = inboxFixture()
      try {
        const { title, question, history } = await navigationExample(files, width)
        await openProject()
        await host.viewport.set(width, 900)
        const attention = find('.inbox-attention-links').getByRole('button', { name: new RegExp(title) })
        await attention.press('Enter')
        const article = find('[data-inbox-message="' + question + '"]')
        await expect(article).toBeFocused()
        await expect(article).toBeInViewport()
        await expect(article.locator('.inbox-question')).toBeVisible()
        await article.press('Escape')
        const action = find('[data-row="question:' + question + ':' + owner + '"]')
        await expect(action).toBeFocused()
        await expect(action).toHaveAttribute('aria-current', 'true')
        const row = find('[data-row="' + history.id + '"]')
        await expect(row).not.toBeAttached()
        await find('.view-options').click()
        await expect(find('[data-filter=needs]')).toHaveAttribute('aria-pressed', 'true')
        await find('[data-filter=all]').click()
        await expect(row).toBeVisible()
        await changeDensity('compact')
        await expect(row).toBeVisible()
        await expect(row.locator('.snippet')).not.toBeAttached()
        await changeDensity('standard')
        await expect(row.locator('.snippet')).toContainText('Absatz 1')
        await restorePosition('.chat-list', 120)
        await row.press('Enter')
        await expect(row).toHaveAttribute('aria-current', 'true')
        const heading = find('.conversation h2')
        await expect(heading).toHaveText('Verlauf ' + width)
        await restorePosition('.timeline', 180, history.id)
        await expect(heading).toHaveText('Verlauf ' + width)
        await expect(row).toHaveAttribute('aria-current', 'true')
        await heading.press('Escape')
        await expect(row).toBeFocused()
        await find('.view-options').click()
        await expect(find('[data-filter=all]')).toHaveAttribute('aria-pressed', 'true')
        await find('[data-filter=needs]').click()
        await expect(action).toBeVisible()
        await expect(row).not.toBeAttached()
      } finally {
        await host.viewport.clear()
        await files.cleanup()
      }
    })
  }
}
