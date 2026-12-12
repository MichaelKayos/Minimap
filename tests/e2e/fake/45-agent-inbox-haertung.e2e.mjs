import { mkdir, mkdtemp, rm, symlink, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { host } from '../support/driver.mjs'
import {
  e2eRoot,
  expect,
  find,
  inPage,
  page,
  restartApp,
  switchTo,
  test,
  waitUntil,
  windows
} from '../support/harness.mjs'
import { nordlicht } from './support/nordlicht.mjs'
import {
  environmentReady,
  openFolder,
  pick,
  project,
  showStartPage,
  switchToNewWindow,
  withDialogs
} from './support/shared.mjs'
import {
  changeLimits,
  chatRoot,
  deliverySnapshot,
  inboxFixture,
  openInbox,
  owner,
  qaAgent,
  qaRelay,
  snapshot,
  waitForDelivery
} from './support/inbox-fixture.mjs'

const started = (messageId) => waitForDelivery(messageId, 'running')
const completed = (messageId) => waitForDelivery(messageId, 'completed')

nordlicht(({ openProject }) => {
  test('nimmt nach einem Absturz nur bekannte wartende Zustellungen wieder auf', async () => {
    test.setTimeout(75_000)
    const files = inboxFixture()
    let before
    try {
      await files.profile(qaAgent)
      const thread = await files.thread('Neustart der Inbox')
      const historical = await files.message(thread, 'Historische Frage INBOX_REPLY')
      await openProject()
      await openInbox()
      before = (await deliverySnapshot()).settings
      const running = await files.message(thread, 'INBOX_WAIT')
      await started(running)
      await changeLimits({ paused: true })
      const pending = await files.thread('Vorgemerkte Zustellung')
      const queued = await files.message(pending, 'INBOX_REPLY')
      await waitForDelivery(queued, 'queued')

      try {
        await host.process.crashMain()
      } finally {
        await restartApp()
      }
      await openProject()
      await openInbox()
      const uncertain = await waitForDelivery(running, 'uncertain')
      expect(uncertain.attempt).toBe(1)
      expect((await waitForDelivery(queued, 'queued')).attempt).toBe(0)
      await changeLimits({ paused: false })
      expect((await completed(queued)).attempt).toBe(1)
      const relevant = (await deliverySnapshot()).deliveries.filter(({ threadId }) => threadId === thread.id)
      expect(relevant.find(({ messageId }) => messageId === running)).toMatchObject({ status: 'uncertain', attempt: 1 })
      expect(relevant.some(({ messageId }) => messageId === historical)).toBe(false)
    } finally {
      try {
        if (before) await changeLimits(before)
      } finally {
        await files.cleanup()
      }
    }
  })

  test('behandelt mit dem Branch geladene Nachrichten als Historie', async () => {
    const files = inboxFixture()
    const git = join(project, '.git')
    await mkdir(git)
    const indexLock = join(git, 'index.lock')
    try {
      await writeFile(join(git, 'HEAD'), 'ref: refs/heads/inbox-vorher\n')
      await files.profile(qaAgent)
      await openProject()
      await openInbox()
      const initial = await snapshot()
      // Der Fake bildet die Sperre und die Reihenfolge eines Checkouts am Dateisystem ab.
      await writeFile(indexLock, '', { flag: 'wx' })
      const thread = await files.thread('Mit dem anderen Branch geladen')
      const imported = await files.message(thread, 'INBOX_REPLY aus dem Checkout')
      await writeFile(join(git, 'HEAD'), 'ref: refs/heads/inbox-nachher\n')
      await unlink(indexLock)
      await waitUntil(async () => {
        const model = await snapshot()
        return (
          model.baseline > initial.baseline &&
          model.checkout === 'ref: refs/heads/inbox-nachher' &&
          model.threads.some((chat) => chat.messages.some(({ id, isNew }) => id === imported && !isNew))
        )
      })
      await expect(find('.chat-item*=Mit dem anderen Branch geladen')).toBeVisible()
      const fresh = await files.message(thread, 'INBOX_REPLY nach dem Checkout')
      await completed(fresh)
      expect((await deliverySnapshot()).deliveries.some(({ messageId }) => messageId === imported)).toBe(false)
    } finally {
      await files.cleanup()
      await rm(git, { recursive: true, force: true })
      // Ohne Repository beginnt eine neue Grundlinie. Bis die Inbox das gesehen hat, würde sie
      // Nachrichten des nächsten Falls als Historie übernehmen und nicht zustellen.
      await waitUntil(async () => (await snapshot()).checkout === null)
    }
  })

  test('hält die Kausalkette auch in einem neuen Chat an der Grenze an', async () => {
    const files = inboxFixture()
    let before
    try {
      await files.profile(qaAgent, [owner, qaRelay])
      await files.profile(qaRelay)
      await openProject()
      await openInbox()
      before = (await deliverySnapshot()).settings
      await changeLimits({ activations: 1 })
      const start = await files.thread('Kette beginnen')
      const seed = await files.message(start, 'Bitte vorbereiten INBOX_REPLY')
      await completed(seed)
      const follow = await files.thread('Grenze über Chat hinweg', { created_by: qaAgent })
      const blocked = await files.message(follow, 'Weitergabe in einen neuen Chat', {
        from: qaAgent,
        to: [qaRelay],
        correlation_id: seed
      })
      expect(await waitForDelivery(blocked, 'blocked')).toMatchObject({ reason: 'activation-limit', attempt: 0 })
      await find('.chat-item*=Grenze über Chat hinweg').click()
      await expect(find('.chain-stop')).toContainText('angehalten')
      await expect(find('.chain-stop')).toContainText('1 von 1')
    } finally {
      try {
        if (before) await changeLimits(before)
      } finally {
        await files.cleanup()
      }
    }
  })

  test('verweigert fremde Pfade und trennt Zustellungen zwischen Umgebungsfenstern', async () => {
    test.setTimeout(70_000)
    const files = inboxFixture()
    const foreign = await mkdtemp(join(e2eRoot, 'inbox-fremd-'))
    /** @type {string | undefined} */
    let junction
    try {
      await files.profile(qaAgent)
      const primary = await openProject()
      await openInbox()
      const local = await files.thread('Lokale Sicherheitsprobe')
      const outside = await files.thread('Fremder Chat', {}, join(foreign, '.minimap', 'chats'))
      const linked = await files.message(outside, 'INBOX_REPLY über Verweis')
      junction = join(chatRoot, outside.id)
      await symlink(outside.folder, junction, 'junction')

      const forged = await files.message(local, 'INBOX_REPLY vom System', { from: 'system:fake' })
      const traversal = await files.message(local, 'INBOX_REPLY mit Sprung', {
        references: [{ kind: 'artifact', path: '../fremd.md' }]
      })
      const absolute = await files.message(local, 'INBOX_REPLY mit fremdem Pfad', {
        references: [{ kind: 'artifact', path: join(foreign, 'fremd.md') }]
      })
      const valid = await files.message(local, 'INBOX_REPLY der erlaubten Datei')
      const delivery = await completed(valid)
      const list = await snapshot()
      expect(list.threads.some(({ id }) => id === outside.id)).toBe(false)
      expect(list.diagnostics).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ entry: expect.stringContaining(forged), reason: 'invalid-fields' }),
          expect.objectContaining({ entry: expect.stringContaining(traversal), reason: 'unsafe-reference' }),
          expect.objectContaining({ entry: expect.stringContaining(absolute), reason: 'unsafe-reference' })
        ])
      )
      expect(
        (await deliverySnapshot()).deliveries.filter(({ messageId }) =>
          [linked, forged, traversal, absolute].includes(messageId)
        )
      ).toEqual([])

      await showStartPage()
      await withDialogs(async ({ choose }) => {
        await pick(choose, foreign)
        const known = windows()
        await openFolder().click()
        await switchToNewWindow(known, environmentReady)
      })
      await openInbox()
      expect((await snapshot()).threads.map(({ id }) => id)).toEqual([outside.id])
      expect((await deliverySnapshot()).deliveries).toEqual([])
      const crossWindow = await inPage(
        (id) => window.minimap.inbox.controlDelivery({ id, action: 'cancel' }),
        delivery.id
      )
      expect(crossWindow).toEqual({ reason: 'missing' })
      await switchTo(primary)
      expect((await deliverySnapshot()).deliveries.find(({ id }) => id === delivery.id)?.status).toBe('completed')
    } finally {
      if (junction) await rm(junction, { force: true })
      await files.cleanup()
      await rm(foreign, { recursive: true, force: true })
    }
  })

  test('erreicht Inbox, Frage, Dialog und Composer mit der Tastatur', async () => {
    const files = inboxFixture()
    try {
      await files.profile(qaAgent)
      const thread = await files.thread('Tastaturprobe Inbox')
      const question = await files.message(thread, 'Welche Fassung soll gelten?', {
        from: qaAgent,
        to: [owner],
        kind: 'decision_request',
        question: { reason: 'Eine Entscheidung ist offen', impact: 'Die Probe wartet', options: ['Aktuell', 'Später'] }
      })
      await openProject()
      await host.viewport.set(700, 760)
      const attention = find('button*=Tastaturprobe Inbox', find('.inbox-attention-links'))
      await attention.press('Enter')
      const article = find('[data-inbox-message="' + question + '"]')
      await expect(article).toBeFocused()
      await expect(article.getByRole('button', { name: 'Entscheiden' })).toBeDisabled()
      const option = article.getByRole('radio', { name: 'Aktuell' })
      await option.press('Space')
      await expect(article.getByRole('button', { name: 'Entscheiden' })).toBeEnabled()

      const dismiss = article.getByRole('button', { name: 'Erledigen …' })
      await dismiss.press('Enter')
      const dialog = page().getByRole('dialog', { name: 'Erledigen ohne Antwort' })
      await expect(dialog.getByRole('textbox')).toBeFocused()
      await dialog.press('Escape')
      await expect(dialog).not.toBeAttached()
      await expect(dismiss).toBeFocused()

      const composer = find('.composer').getByRole('textbox', { name: 'Nachricht', exact: true })
      await composer.fill('Tastaturentwurf')
      await expect(composer).toBeFocused()
      const back = find('.conversation button[aria-label="Zurück zur Liste"]')
      await back.press('Enter')
      const picked = find('.chat-item*=Tastaturprobe Inbox')
      await expect(picked).toBeFocused()
      await expect(picked).toHaveAttribute('aria-current', 'true')
      await picked.press('Enter')
      await expect(composer).toHaveValue('Tastaturentwurf')
    } finally {
      await files.cleanup()
    }
  })
})
