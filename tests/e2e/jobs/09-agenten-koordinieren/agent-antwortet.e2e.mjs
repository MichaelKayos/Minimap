// Job 09 „Agenten koordinieren“, Use Case 6 (job.md). Den Turn des Agenten spielt die Ersatz-CLI
// (`printInboxTurn` in tests/fakes/platform.ts): INBOX_REPLY antwortet, INBOX_WAIT läuft bis zum Stopp,
// INBOX_FAIL scheitert, INBOX_MCP antwortet mit den MCP-Servern aus dem Aufruf.
// Jede Journey hat ihren eigenen Agenten: Die Freigabe einer Rolle bleibt im Profil der App.
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { byRole, e2eRoot, expect, inPage, test, waitUntil } from '../../support/harness.mjs'
import { approveInboxRole } from '../../support/inbox-role.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'
import { project, sidebarTab, treeRow } from '../../support/shared.mjs'
import {
  agentsFile,
  useStartState,
  chatRow,
  chatText,
  conversation,
  filterButton,
  newChatButton,
  newChats,
  openInbox,
  writeProfile
} from './ausgangslage.mjs'

const newChat = () => byRole('dialog', 'Neue Unterhaltung')
const deliveryDialog = () => byRole('dialog', 'Zustellung')
const deliveryButton = (agent) => byRole('button', new RegExp(`^an ${agent}`))
const transcripts = join(e2eRoot, 'claude', 'projects', project.replace(/[^a-zA-Z0-9]/g, '-'))

/** Profil anlegen, Nordlicht und Inbox öffnen, die neue Rolle freigeben. */
async function approvedAgent(openProject, id, name) {
  await writeProfile(id, { name })
  await openProject()
  await openInbox()
  await approveInboxRole(id)
}

async function send(agent, text) {
  await newChatButton().click()
  await newChat()
    .getByRole('checkbox', { name: new RegExp(agent) })
    .check()
  await newChat().getByRole('textbox').first().fill(text)
  await byRole('button', 'Senden', newChat()).click()
}

nordlicht(({ openProject }) => {
  test.describe('Agenten koordinieren › Einen Agenten antworten lassen', () => {
    const state = useStartState({ ignoreChats: true })

    test('Die Antwort des Agenten steht im Chat und als Nachricht im Chat-Ordner', async () => {
      await test.step('Umgebung Nordlicht öffnen, Inbox: Die neue Rolle wartet', async () => {
        await writeProfile('e2e-zusteller', { name: 'E2E Zusteller' })
        await openProject()
        await openInbox()
        await expect(byRole('button', 'Rollen prüfen')).toBeVisible()
      })

      await test.step('Rolle „E2E Zusteller“ prüfen und freigeben', async () => {
        await approveInboxRole('e2e-zusteller')
        await expect(byRole('button', 'Rollen prüfen')).toHaveCount(0)
      })

      await test.step('„Neue Unterhaltung“ an „E2E Zusteller“, „INBOX_REPLY“, „Senden“', async () => {
        await send('E2E Zusteller', 'INBOX_REPLY')
        await expect(byRole('heading', 'INBOX_REPLY', conversation('INBOX_REPLY'))).toBeVisible()
      })

      await test.step('Die Zustellung ist erledigt', async () => {
        await expect(deliveryButton('E2E Zusteller')).toContainText('erledigt')
      })

      await test.step('Die Antwort steht im Chat', async () => {
        await expect(conversation('INBOX_REPLY')).toContainText('Antwort der Ersatz-CLI')
      })

      await test.step('Im Chat-Ordner liegt die Antwort von agent:e2e-zusteller', async () => {
        const [created] = await newChats(state.chats)
        const text = await chatText(created ?? '')
        expect(text.includes('Antwort der Ersatz-CLI') && /^from: agent:e2e-zusteller$/m.test(text)).toBe(true)
      })
    })

    // Andere Grenze: der Gedanke des mitgelieferten Agenten, mit dem Server `minimap` der App in `--mcp-config`
    // (`mcpServerMinimap` ist ab Werk an). Er hat kein Profil im Projekt, also auch keine Rolle zum Prüfen.
    test('Der mitgelieferte Agent „Minimap“ antwortet mit angemeldetem Claude und den Werkzeugen der App', async () => {
      await test.step('Umgebung Nordlicht öffnen, Inbox: Die Einstellung „mcpServerMinimap“ ist an', async () => {
        await openProject()
        await openInbox()
        await expect(newChatButton()).toBeVisible()
        expect(await inPage(async () => (await window.minimap.settings.all()).mcpServerMinimap)).toBe(true)
      })

      await test.step('„Neue Unterhaltung“ an „Minimap“, „INBOX_MCP“, „Senden“', async () => {
        await send('Minimap', 'INBOX_MCP')
        await expect(byRole('heading', 'INBOX_MCP', conversation('INBOX_MCP'))).toBeVisible()
      })

      await test.step('Die Antwort steht im Chat; der Turn bekam den Server „minimap“', async () => {
        await expect(conversation('INBOX_MCP')).toContainText('Antwort der Ersatz-CLI mit MCP: minimap')
      })

      await test.step('Im Chat-Ordner liegt die Antwort von agent:assistant', async () => {
        const [created] = await newChats(state.chats)
        const text = await chatText(created ?? '')
        expect(text.includes('Antwort der Ersatz-CLI') && /^from: agent:assistant$/m.test(text)).toBe(true)
      })
    })

    // Andere Grenze: Abbruch des laufenden Prozesses (Signal an die Ersatz-CLI).
    test('Eine laufende Zustellung lässt sich stoppen, und es kommt keine Antwort', async () => {
      await test.step('Umgebung Nordlicht öffnen, Rolle „E2E Stopper“ freigeben', async () => {
        await approvedAgent(openProject, 'e2e-stopper', 'E2E Stopper')
        await expect(newChatButton()).toBeVisible()
      })

      await test.step('„Neue Unterhaltung“ an „E2E Stopper“, „INBOX_WAIT“, „Senden“', async () => {
        await send('E2E Stopper', 'INBOX_WAIT')
        await expect(deliveryButton('E2E Stopper')).toContainText('in Arbeit')
      })

      await test.step('Zustellung öffnen', async () => {
        await deliveryButton('E2E Stopper').click()
        await expect(byRole('button', 'Stoppen', deliveryDialog())).toBeVisible()
      })

      await test.step('„Stoppen“', async () => {
        await byRole('button', 'Stoppen', deliveryDialog()).click()
        await expect(byRole('row', /E2E Stopper/, deliveryDialog())).toContainText('abgebrochen')
      })

      await test.step('Im Chat-Ordner liegt nur die eigene Nachricht', async () => {
        const [created] = await newChats(state.chats)
        expect((await chatText(created ?? '')).match(/^from: /gm)).toEqual(['from: '])
      })
    })

    // Andere Grenze: gemeinsames Journal der Aufträge und ein zweiter Auftrag im Chat-Ordner.
    test('Ein gescheiterter Auftrag geht noch einmal an denselben Agenten, und er antwortet', async () => {
      const job = () => byRole('dialog', 'INBOX_FAIL')
      await test.step('Umgebung Nordlicht öffnen, Rolle „E2E Wiederholer“ freigeben', async () => {
        await approvedAgent(openProject, 'e2e-wiederholer', 'E2E Wiederholer')
        await expect(newChatButton()).toBeVisible()
      })

      await test.step('„Neue Unterhaltung“ an „E2E Wiederholer“, „INBOX_FAIL“, „Senden“', async () => {
        await send('E2E Wiederholer', 'INBOX_FAIL')
        await expect(deliveryButton('E2E Wiederholer')).toContainText('gescheitert')
      })

      await test.step('Zurück zur Liste, Filter „Braucht dich“', async () => {
        await openInbox()
        await filterButton('Braucht dich').click()
        await expect(chatRow('INBOX_FAIL')).toBeVisible()
      })

      await test.step('Unterhaltung und Zustellung öffnen, „Klären“', async () => {
        await chatRow('INBOX_FAIL').click()
        await deliveryButton('E2E Wiederholer').click()
        await byRole('button', 'Klären', deliveryDialog()).click()
        await expect(job().getByRole('combobox', { name: 'Auftrag' })).toHaveValue('again')
      })

      await test.step('Grund „INBOX_REPLY“, „Übernehmen“', async () => {
        await job().getByRole('textbox', { name: 'Grund oder Ergebnis' }).fill('INBOX_REPLY')
        await byRole('button', 'Übernehmen', job()).click()
        await expect(conversation('INBOX_FAIL')).toContainText('Antwort der Ersatz-CLI')
      })

      await test.step('Unter „Braucht dich“ steht die Unterhaltung nicht mehr', async () => {
        await openInbox()
        await expect(chatRow('INBOX_FAIL')).toBeVisible()
        await filterButton('Braucht dich').click()
        await expect(chatRow('INBOX_FAIL')).toHaveCount(0)
      })

      await test.step('Im Chat-Ordner liegen die Frage, genau ein neuer Auftrag und eine Antwort', async () => {
        const [created] = await newChats(state.chats)
        const text = await chatText(created ?? '')
        const count = (kind) => text.split('\n').filter((line) => line === `kind: ${kind}`).length
        expect(['question', 'assignment', 'response'].map(count)).toEqual([1, 1, 1])
      })
    })

    // Andere Grenze: Transkript und Liste der Sessions von Claude Code auf der Platte.
    test('Der Verlauf des Agenten steht nur lesend in der Zustellung, nicht unter den Sessions', async () => {
      const logText = 'Nur über die Zustellungsdetails lesbar.'
      const title = 'Privater Inbox-Turn'
      await test.step('Umgebung Nordlicht öffnen, Rolle „E2E Verlauf“ freigeben', async () => {
        await approvedAgent(openProject, 'e2e-verlauf', 'E2E Verlauf')
        await expect(newChatButton()).toBeVisible()
      })

      await test.step('„Neue Unterhaltung“ an „E2E Verlauf“, „INBOX_REPLY“, „Senden“', async () => {
        await send('E2E Verlauf', 'INBOX_REPLY')
        await expect(deliveryButton('E2E Verlauf')).toContainText('erledigt')
      })

      await test.step('Claude Code führt die Session mit Transkript im Hintergrund, Bereich Sessions', async () => {
        // Wie Claude Code selbst: Transkript mit Titel und ein Eintrag in `agents.json`.
        const [threadId] = await newChats(state.chats)
        const sessionId = await waitUntil(() =>
          inPage(
            async (id) =>
              (await window.minimap.inbox.deliveries()).deliveries.find((row) => row.threadId === id)?.sessionId,
            threadId
          )
        )
        // Daneben eine gewöhnliche Session: Steht sie in der Liste, hat die Liste beide gelesen.
        const visible = { sessionId: randomUUID(), title: 'Gewöhnliche Hintergrund-Session' }
        const agents = JSON.parse(await readFile(agentsFile, 'utf8'))
        for (const session of [{ sessionId, title }, visible]) {
          const transcript = join(transcripts, `${session.sessionId}.jsonl`)
          state.extra.push(transcript)
          const row = { sessionId: session.sessionId, cwd: project, timestamp: new Date().toISOString() }
          await writeFile(
            transcript,
            [
              { ...row, type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: logText }] } },
              { type: 'custom-title', sessionId: session.sessionId, customTitle: session.title }
            ]
              .map((entry) => JSON.stringify(entry))
              .join('\n') + '\n'
          )
          const id = session.sessionId.slice(0, 8)
          agents.push({
            sessionId: session.sessionId,
            id,
            cwd: project,
            kind: 'background',
            status: 'idle',
            startedAt: Date.now()
          })
        }
        await writeFile(agentsFile, JSON.stringify(agents))
        await waitUntil(() => inPage(async (id) => 'ok' in (await window.minimap.inbox.transcript(id)), sessionId))
        await sidebarTab('workspace').click()
        await treeRow(visible.title).waitFor()
        await expect(treeRow(title)).toHaveCount(0)
      })

      await test.step('Inbox, Chat öffnen, Zustellung öffnen', async () => {
        await openInbox()
        await chatRow('INBOX_REPLY').click()
        await deliveryButton('E2E Verlauf').click()
        await expect(byRole('button', 'Verlauf ansehen', deliveryDialog())).toBeVisible()
      })

      await test.step('„Verlauf ansehen“', async () => {
        await byRole('button', 'Verlauf ansehen', deliveryDialog()).click()
        await expect(byRole('dialog', 'Verlauf')).toContainText(logText)
      })

      await test.step('Der Verlauf ist nur lesend', async () => {
        await expect(byRole('dialog', 'Verlauf')).toContainText('nur lesen')
      })

      await test.step('„Zurück“', async () => {
        await byRole('button', 'Zurück', byRole('dialog', 'Verlauf')).click()
        await expect(deliveryDialog()).toBeVisible()
      })
    })
  })
})
