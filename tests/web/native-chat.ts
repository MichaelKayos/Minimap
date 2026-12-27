import { createPinia } from 'pinia'
import { scheduled } from './native-scheduled'
import { destination } from '../../src/shared/sessions/native-handoff'
import { inventory } from '../../src/shared/sessions/native-inventory'
import { extensionDemo } from './native-extension-demo'
import { createApp } from 'vue'
import * as v from 'valibot'
import repair from '../../fixtures/native-review/repair.json'
import { nativeReview, comparedLines } from '../../src/shared/sessions/native-review'
import { nativeChangesResult } from '../../src/shared/sessions/native-changes'
import { gitStatus } from '../../src/shared/sessions/native-git'
import { teamState, type TeamState } from '../../src/shared/sessions/native-team'
import { nativeSessionId, accountId } from '../../src/shared/sessions/native-values'
import { native, conversation } from '../../src/shared/contract/native'
import { savedDraft } from '../../src/shared/sessions/native-draft'
import { applyNativeEvent, nativeEvent } from '../../src/shared/sessions/native-session'
import { filledEntry } from '../../src/shared/contract/values'
import { clipboard } from '../../src/shared/contract/clipboard'
import { setLanguage } from '../../src/renderer/src/composables/use-i18n'
import NativeChat from '../../src/renderer/src/components/sessions/NativeChat.vue'
import '../../src/renderer/src/styles.css'
import '../../src/renderer/src/sessions/status.css'
import type { FakeTransport } from '../support/fake-transport'

const sidebarFile = 'src/authentication/session/restore-previously-confirmed-browser-session-after-restart.test.ts'
/** Die Seitenleiste hat 380 px, auch wenn das Fenster breiter ist. Kein echter Anbieter. */
function sidebarRun(fake: FakeTransport, value: v.InferOutput<typeof conversation>, scenario: string) {
  const { sessionId } = value.snapshot
  const runId = 'sidebar'
  const turn = v.parse(conversation.entries.history.item, {
    commandId: runId,
    prompt: 'Prüfe die Wiederanmeldung nach einem Neustart.',
    references: [{ kind: 'file', entry: sidebarFile }],
    events: []
  })
  value.history.push(turn)
  function record(body: object, publish = false) {
    const event = v.parse(nativeEvent, { sessionId, runId, sequence: value.snapshot.sequence + 1, ...body })
    const next = applyNativeEvent(value.snapshot, event)
    if ('reason' in next) throw Error(next.reason)
    value.snapshot = next
    turn.events.push(event)
    if (publish) fake.emit(native.updated, event)
  }
  const approval = ['approval', 'claude'].includes(scenario)
  if (scenario === 'claude')
    value.snapshot = v.parse(conversation.entries.snapshot, { ...value.snapshot, providerId: 'claude' })
  record({
    kind: 'started',
    config: {
      cwd: '/nordlicht',
      profile: approval ? 'approval' : 'read-only',
      model: 'demo',
      effort: null,
      ...(scenario === 'approval' ? { shell: true } : {})
    }
  })
  record({ kind: 'text-delta', text: 'Ich prüfe, ob die App nach dem Neustart das richtige Konto verwendet.' })
  if (scenario === 'steer') {
    fake.answer(native.steer, (input) => {
      if (input.sessionId !== sessionId || input.runId !== runId) return { reason: 'wrong-run' }
      record({ kind: 'steered', text: input.text }, true)
      return { value: true }
    })
  } else if (scenario !== 'queue') {
    const request =
      scenario === 'claude'
        ? {
            kind: 'file',
            actionId: 'edit',
            requestId: 'edit-once',
            subject: 'src/login.ts',
            change: { operation: 'edit', preview: '- return previousSession\n+ return verifiedSession' }
          }
        : {
            kind: approval ? 'command' : 'question',
            actionId: 'check',
            requestId: 'permission',
            subject: approval ? 'npm test -- ' + sidebarFile : 'Welchen Anmeldeweg soll ich zuerst prüfen?'
          }
    record({ kind: 'requested', request })
    fake.answer(native.answer, (input) => {
      if (input.requestId !== request.requestId || input.subject !== request.subject) return { reason: 'wrong-request' }
      const { decision, requestId, actionId } = input
      record({ kind: 'resolved', decision, requestId, actionId }, true)
      record({ kind: 'completed' }, true)
      return { value: true }
    })
  }
  fake.answer(native.interrupt, () => {
    record({ kind: 'interrupted' }, true)
    return { value: true }
  })
}

function demoProvider(query: URLSearchParams) {
  if (query.get('sidebar') !== 'plan' && !query.has('inventory')) return 'fake'
  return query.get('agent') === 'claude' ? 'claude' : 'codex'
}

/** Eine Session ohne Laufzeit für den Tastatur- und Split-Test unter /?view=native. */
export function showNativeChat(fake: FakeTransport) {
  scheduled(fake)
  const query = new URLSearchParams(location.search)
  const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
  const config = { model: 'demo', cwd: '/nordlicht', effort: null, profile: 'read-only' }
  const value = v.parse(conversation, {
    snapshot: {
      phase: 'free',
      sequence: 0,
      lastRun: { runId: 'demo', config, result: { kind: 'completed' } },
      contextUsage: { used: 48640, limit: 128000, origin: 'reported', model: 'demo', current: true },
      providerId: demoProvider(query),
      accountId: 'local',
      threadId: 'demo',
      sessionId
    },
    history: []
  })
  const reviewMode = query.has('review')
  const sidebar = query.get('sidebar')
  const planMode = sidebar === 'plan'
  const approval = extensionDemo(fake, query)
  function add(prompt: string, answer: string) {
    const run = reviewMode ? repair.runs[value.history.length] : undefined
    const runId = String(value.history.length + 1)
    const event = () => ({ sessionId, runId, sequence: ++value.snapshot.sequence })
    const turn = v.parse(conversation.entries.history.item, {
      commandId: runId,
      prompt,
      events: [
        { ...event(), kind: 'started', config },
        { ...event(), kind: 'text-delta', text: answer },
        ...(run?.exitCode === 0
          ? [
              {
                ...event(),
                kind: 'tool',
                tool: {
                  actionId: 'edit',
                  action: 'file',
                  status: 'completed',
                  provenance: 'provider',
                  target: repair.entry,
                  diff: { text: repair.patch, coverage: 'unknown', base: null }
                }
              }
            ]
          : []),
        {
          ...event(),
          kind: 'tool',
          tool: {
            actionId: 'test',
            action: 'command',
            status: run?.status ?? 'completed',
            provenance: 'observed',
            target: 'npm test',
            output: run ? { text: run.output, truncated: false } : undefined,
            exitCode: run?.exitCode ?? 0
          }
        },
        { ...event(), kind: 'completed' }
      ]
    })
    value.history.push(turn)
  }
  if (sidebar && !planMode) {
    sidebarRun(fake, value, sidebar)
  } else if (reviewMode) {
    add('Teste die Anmeldung.', 'Ein Test schlägt fehl.')
    add('Korrigiere den Rückgabewert und prüfe die Änderung.', 'Die Änderung ist im Arbeitsordner.')
    fake.answer(native.review, () => ({
      value: v.parse(nativeReview, {
        entry: repair.entry,
        cwd: config.cwd,
        source: repair.after,
        state: 'text',
        base: repair.base,
        version: repair.version,
        diff: comparedLines(repair.before, repair.after),
        patch: repair.patch,
        partial: false
      })
    }))
  } else {
    add(
      'Wie funktioniert die Anmeldung?',
      'Der Browser bestätigt die Anmeldung. Die App prüft anschließend das Konto und öffnet die Session im Projektordner.'
    )
    add(
      'Was passiert, wenn ich das Fenster schließe?',
      'Der Auftrag läuft weiter. Beim nächsten Öffnen lädt die App den aktuellen Stand und ergänzt die fehlenden Nachrichten.'
    )
  }
  fake.answer(native.saveDraft, ({ draft }) => {
    if (planMode || sidebar === 'steer') sessionStorage.setItem('test-draft', JSON.stringify(draft))
    return { value: true }
  })
  fake.answer(native.snapshot, () => {
    const raw = (planMode || sidebar === 'steer') && sessionStorage.getItem('test-draft')
    return { value: raw ? { ...value, draft: v.parse(savedDraft, JSON.parse(raw)) } : value }
  })
  let staged = false
  let restored = false
  let head = '1'.repeat(40)
  fake.answer(native.gitStatus, ({ base }) => ({
    value: v.parse(gitStatus, {
      cwd: config.cwd,
      branch: 'fix/login',
      head,
      version: 'a'.repeat(64),
      staged: staged ? [repair.entry] : [],
      repository: 'example/demo',
      bases: ['main', 'develop'],
      base: base ?? 'main',
      remoteBase: true,
      subject: 'Fix login',
      comparison: { ancestor: '2'.repeat(40), files: [{ entry: repair.entry, added: 1, removed: 1 }], partial: false }
    })
  }))
  fake.answer(native.gitAction, ({ action }) => {
    if (action === 'commit') {
      staged = false
      head = '3'.repeat(40)
      return { value: { action, hash: head } }
    }
    if (action === 'push') return { value: { action } }
    if (action === 'create') return { value: { action, number: 12 } }
    return {
      value: {
        action,
        number: 12,
        partial: false,
        items: [
          { kind: 'check', heading: 'Tests · failure', body: 'login.test.ts' },
          { kind: 'review', heading: 'Maria', body: 'Test both states.' }
        ]
      }
    }
  })
  fake.answer(native.changes, ({ scope, commandId }) => {
    const workspace = scope === 'worktree'
    const actions = workspace ? [staged ? 'unstage' : 'stage'] : ['revert']
    const show = reviewMode && !restored && (scope !== 'turn' || commandId !== '1')
    return {
      value: v.parse(nativeChangesResult, {
        cwd: config.cwd,
        partial: false,
        turns: value.history.map(({ commandId, prompt }) => ({ commandId, prompt })),
        files: show
          ? [
              {
                entry: repair.entry,
                version: repair.version,
                sequence: 7,
                state: 'modified',
                origin: workspace ? 'workspace' : 'agent',
                actions,
                before: repair.before,
                after: repair.after,
                hunks: [{ start: 3, removed: ['  return !active'], added: ['  return active'] }]
              }
            ]
          : []
      })
    }
  })
  fake.answer(native.changeFile, ({ action }) => {
    if (action === 'revert') restored = true
    else staged = action === 'stage'
    return { value: true }
  })
  fake.answer(native.files, () => ({
    value: v.parse(v.array(filledEntry), sidebar ? [sidebarFile] : ['src/main.ts', 'src/index.ts', 'README.md'])
  }))
  fake.answer(native.skills, () => ({ value: ['review', 'commit'] }))
  fake.answer(native.inventory, () => {
    const provider = value.snapshot.providerId
    if (provider !== 'claude' && provider !== 'codex') return { reason: 'unsupported' }
    const path = provider === 'claude' ? 'CLAUDE.md' : 'AGENTS.md'
    return {
      value: v.parse(inventory, {
        provider,
        partial: false,
        records: [
          { category: 'instructions', location: path, source: 'project', name: path, entry: path, state: 'found' },
          {
            category: 'mcp',
            ...(query.has('extensions') ? { version: 'demo' } : {}),
            location: provider === 'claude' ? '.mcp.json' : 'config.toml',
            source: 'project',
            name: 'design',
            state: 'configured'
          },
          { category: 'skills', location: 'skills', source: 'project', name: 'review', state: 'found' }
        ]
      })
    }
  })
  const team: TeamState = { members: [] }
  fake.answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: v.parse(accountId, 'demo') }))
  fake.answer(native.folders, () => ({ value: [{ key: 'root', path: '/nordlicht', busy: false }] }))
  fake.answer(native.team, () => ({ value: team }))
  fake.answer(native.teamEvidence, () => ({
    value: {
      items: [
        { key: 'a'.repeat(64), kind: 'change', label: repair.entry + ':3', text: repair.patch, partial: false },
        { key: 'b'.repeat(64), kind: 'check', label: 'npm test', text: 'PASS login.test.ts', partial: false }
      ],
      partial: false
    }
  }))
  fake.answer(native.teamLaunch, ({ goal, providerId, id, kind }) => {
    const child = v.parse(nativeSessionId, crypto.randomUUID())
    const member = v.parse(teamState.entries.members.item, {
      sessionId: child,
      id,
      kind,
      title: goal,
      providerId,
      state: 'completed',
      cwd: '/nordlicht',
      pending: 0,
      activity: 'npm test',
      result: 'Review completed',
      partial: false,
      files: [repair.entry]
    })
    team.members.push(member)
    return { value: child }
  })
  if (query.has('handoff')) {
    fake.answer(native.overview, () => ({ revision: 1, sessions: [] }))
    fake.answer(native.saveTransfer, () => ({ value: true }))
    fake.answer(native.transferInfo, () => ({ value: { links: [] } }))
    fake.answer(native.transfer, ({ kind, providerId, id, name, folder }) => ({
      value: v.parse(destination, { id, kind, providerId, name, cwd: folder.path, sessionId: crypto.randomUUID() })
    }))
  }
  fake.answer(native.capabilities, () => ({
    value: {
      version: '1',
      models: [
        { id: 'demo', efforts: ['low', 'medium', 'high'], defaultEffort: null, images: true },
        { id: 'compact', efforts: ['low', 'medium'], defaultEffort: 'low', images: false }
      ],
      profiles: approval ? ['read-only', 'approval'] : ['read-only'],
      features: {
        ...(query.has('team') ? { sandbox: 'confirmed' as const } : {}),
        stream: 'confirmed',
        references: 'confirmed',
        steer: sidebar === 'steer' ? 'confirmed' : 'unsupported',
        skills: sidebar === 'claude' ? 'unsupported' : 'confirmed',
        attachments: 'confirmed',
        ...(approval
          ? ({ sandbox: 'confirmed', 'file-approval': 'confirmed', 'command-approval': 'confirmed' } as const)
          : {})
      }
    }
  }))
  fake.answer(native.start, ({ prompt, references, commandId, planAction }) => {
    const response = {
      draft: '- [ ] Bestehende Anmeldung untersuchen\n- [ ] Die Prüfung überarbeiten\n- [ ] Tests ausführen',
      implement: '- [x] 1\n- [x] 2\n'
    }
    add(prompt, planAction ? response[planAction] : 'Nachricht im Testfenster empfangen.')
    value.history.at(-1)!.commandId = commandId
    value.history.at(-1)!.references = references
    return { value }
  })
  fake.answer(clipboard.writeText, () => ({ ok: true }))
  setLanguage(query.get('lang') === 'en' ? 'en' : 'de')
  const style = sidebar ? 'height:100dvh;width:380px' : 'height:100dvh'
  createApp(NativeChat, { sessionId: value.snapshot.sessionId, title: 'Anmeldung prüfen', cwd: config.cwd, style })
    .use(createPinia())
    .mount('#app')
}
