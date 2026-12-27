import { randomUUID } from 'node:crypto'
import { link, mkdir, rm, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { stringify } from 'yaml'
import { expect, find, inPage, waitUntil } from './harness.mjs'
import { goTo, project } from './shared.mjs'

export const owner = 'human:owner'
export const qaAgent = 'agent:inbox-qa-reviewer'
const qaRelay = 'agent:inbox-qa-relay'
export const chatRoot = join(project, '.minimap', 'chats')

export function inboxMarkdown(fields, body = '') {
  return ['---', stringify({ schema_version: 1, ...fields }).trimEnd(), '---', body, ''].join('\n')
}

/** Wie die SOP: erst eine temporäre Datei schreiben, dann atomar sichtbar machen. */
export async function publish(folder, name, content) {
  const temp = join(folder, randomUUID() + '.tmp')
  await writeFile(temp, content, { flag: 'wx' })
  try {
    await link(temp, join(folder, name))
    return performance.now()
  } finally {
    await unlink(temp)
  }
}

export function messageFields(threadId, id, fields = {}) {
  return {
    id,
    thread_id: threadId,
    created_at: new Date().toISOString(),
    from: owner,
    to: [qaAgent],
    kind: 'assignment',
    correlation_id: id,
    expects_response: true,
    ...fields
  }
}

/** Jeder eigene Pfad liegt im temporären E2E-Profil und wird nach dem Fall entfernt. */
export function inboxFixture() {
  /** @type {string[]} */
  const paths = []
  return {
    async profile(actor, targets = [owner], fields = {}) {
      const folder = join(project, '.minimap', 'agents')
      const id = actor.slice('agent:'.length)
      const path = join(folder, id + '.md')
      await mkdir(folder, { recursive: true })
      await writeFile(
        path,
        inboxMarkdown({ id, name: id, activation: 'addressed', allowed_targets: targets, ...fields }),
        {
          flag: 'wx'
        }
      )
      paths.push(path)
    },
    async thread(title, fields = {}, root = chatRoot) {
      const id = randomUUID()
      const folder = join(root, id)
      await mkdir(folder, { recursive: true })
      paths.push(folder)
      await publish(
        folder,
        'thread.md',
        inboxMarkdown({
          id,
          title,
          created_at: new Date().toISOString(),
          created_by: owner,
          participants: [owner, qaAgent, qaRelay],
          ...fields
        })
      )
      return { id, folder }
    },
    async message(thread, body, fields = {}) {
      const id = randomUUID()
      await publish(thread.folder, id + '.md', inboxMarkdown(messageFields(thread.id, id, fields), body))
      return id
    },
    async cleanup() {
      for (const path of paths.reverse())
        await rm(path, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 })
    }
  }
}

export const snapshot = () => inPage(() => window.minimap.inbox.list())
export const deliverySnapshot = () => inPage(() => window.minimap.inbox.deliveries())

// Ein wiederverwendetes Fenster kann noch den Stand vor dem Kopieren der Testdaten zeigen.
// Die Suche liest die Inbox einmal je Eingabe und behält danach die gewählte Zeile.
export function waitForInboxFixture(threadId, messageId) {
  return waitUntil(
    async () => {
      const thread = (await snapshot()).threads.find(({ id }) => id === threadId)
      return !!thread && (!messageId || thread.messages.some(({ id }) => id === messageId))
    },
    { timeoutMsg: 'Die Inbox hat die Testdaten noch nicht eingelesen.' }
  )
}

/** Die Inbox über „Gehe zu“: wählt den Bereich im Ribbon und zeigt die Seite (app-rahmen/65). */
export async function showInbox() {
  await goTo('inbox')
}

// Tab, Filter und die einspaltige Ansicht überleben einen Fensterwechsel.
export async function selectInboxMessages() {
  await find('[data-inbox-tab="messages"]').click()
  await expect(find('.inbox .inbox-body, .inbox > .empty button')).toBeVisible()
  const back = find('.inbox .conversation .back')
  if (await back.isVisible()) await back.click()
  const all = find('button*=Alle', find('.inbox .filter-options'))
  if (await all.isVisible()) {
    await all.click()
    const search = find('.filters .search', find('.inbox'))
    if (await search.inputValue()) await search.clear()
  }
}

export async function openInboxForMeasure() {
  await showInbox()
  await expect(find('h1=Inbox')).toBeVisible()
  await waitUntil(async () => (await snapshot()).baseline > 0)
}
