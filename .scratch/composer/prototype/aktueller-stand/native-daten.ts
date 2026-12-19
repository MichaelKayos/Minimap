/**
 * Die Agenten-Sessions des Clickdummys (composer/04): je Zustand eine eigene Session im falschen Transport, damit der
 * Wechsel im Panel ohne Neuladen eine andere Session zeigt. Aufgebaut wie tests/web/native-chat.ts, ohne dessen
 * Komponenten-Import. Senden, Antworten auf Rückfragen und Unterbrechen spielen gestreamte Ereignisse ab.
 */
import * as v from 'valibot'
import { contract } from '@src/shared/contract'
import { conversation } from '@src/shared/contract/native'
import { filledEntry } from '@src/shared/contract/values'
import { savedDraft, type SavedDraft } from '@src/shared/sessions/native-draft'
import { applyNativeEvent, nativeEvent } from '@src/shared/sessions/native-session'
import { accountId, config as configSchema } from '@src/shared/sessions/native-values'
import type { ClickdummyData } from '@clickdummy/kit'
import type { SampleTransport } from '@clickdummy/workbench'
import { antworten, dateien, fortsetzung, langeDateien, neueAntwort, type Lauf, type Sitzung } from './inhalte'

type Conversation = v.InferOutput<typeof conversation>
type Turn = Conversation['history'][number]

const native = contract.native
const cwd = '/nordlicht'
const config = { model: 'demo', cwd, effort: 'medium', profile: 'read-only' }
const approvalConfig = { ...config, profile: 'approval', shell: true }

export interface Optionen {
  /** Viele Nachrichten, volle Warteschlange, viele Bezüge (`#last`). */
  last?: boolean
  /** Lange Dateinamen in Bezügen und Werkzeugzeilen. */
  langeNamen?: boolean
  /** Der Anbieter bestätigt keine Skills. */
  ohneSkills?: boolean
}

interface Laufend {
  value: Conversation
  draft: SavedDraft | undefined
  /** Läuft beim ersten Öffnen weiter, etwa die Antwort im Zustand „läuft“. */
  weiter: (() => void) | undefined
}

/** Eine Session mit ihrem Verlauf; `record` schreibt ein Ereignis in Verlauf und Snapshot und meldet es auf Wunsch. */
function session(sample: SampleTransport, id: string, sitzung: Sitzung) {
  const value: Conversation = v.parse(conversation, {
    snapshot: {
      phase: 'free',
      sequence: 0,
      lastRun: null,
      contextUsage: { used: sitzung.kontext ?? 48640, limit: 128000 },
      providerId: 'claude',
      accountId: 'local',
      threadId: id,
      sessionId: id
    },
    history: []
  })
  const sessionId = value.snapshot.sessionId
  function record(turn: Turn, body: object, publish = false) {
    const event = v.parse(nativeEvent, {
      sessionId,
      runId: turn.commandId,
      sequence: value.snapshot.sequence + 1,
      ...body
    })
    const next = applyNativeEvent(value.snapshot, event)
    if ('reason' in next) throw Error(`${sitzung.titel}: ${next.reason}`)
    value.snapshot = next
    turn.events.push(event)
    if (publish) sample.emit(native.updated, event)
  }
  function begin(prompt: string, references: unknown[] = [], runId = String(value.history.length + 1)) {
    const turn = v.parse(conversation.entries.history.item, { commandId: runId, prompt, references, events: [] })
    value.history.push(turn)
    return turn
  }
  function close() {
    const event = v.parse(nativeEvent, { sessionId, sequence: value.snapshot.sequence + 1, kind: 'closed' })
    const next = applyNativeEvent(value.snapshot, event)
    if ('reason' in next) throw Error(next.reason)
    value.snapshot = next
    value.history.at(-1)?.events.push(event)
  }
  return { value, record, begin, close }
}

type Session = ReturnType<typeof session>

/** Ein abgeschlossener Lauf: Antwort, Werkzeugzeilen, Abschluss. */
function finished(s: Session, lauf: Lauf, langeNamen: boolean) {
  const turn = s.begin(lauf.frage, lauf.bezuege ?? [])
  s.record(turn, { kind: 'started', config })
  for (const [index, tool] of (lauf.werkzeuge ?? []).entries()) {
    const target = langeNamen && tool.datei ? langeDateien[index % langeDateien.length] : (tool.datei ?? tool.befehl)
    s.record(turn, {
      kind: 'tool',
      tool: {
        actionId: `${turn.commandId}-${index}`,
        action: tool.befehl ? 'command' : 'read',
        status: 'completed',
        provenance: 'observed',
        target,
        ...(tool.befehl ? { exitCode: 0, output: { text: tool.ausgabe ?? '', truncated: false } } : {})
      }
    })
  }
  s.record(turn, { kind: 'text-delta', text: lauf.antwort })
  s.record(turn, { kind: 'completed' })
}

/** Spielt `text` in Stücken als gestreamte Antwort ab und schließt den Lauf danach ab. */
function stream(s: Session, turn: Turn, text: string, vorAbschluss?: () => void) {
  const parts = text.match(/\S+\s*/g) ?? [text]
  let index = 0
  const timer = setInterval(() => {
    if (s.value.snapshot.phase !== 'active') return clearInterval(timer)
    const chunk = parts.slice(index, index + 2).join('')
    index += 2
    if (chunk) s.record(turn, { kind: 'text-delta', text: chunk }, true)
    if (index >= parts.length) {
      clearInterval(timer)
      vorAbschluss?.()
      s.record(turn, { kind: 'completed' }, true)
    }
  }, 400)
}

function queued(id: number, text: string) {
  return { id: `q${id}`, text, quote: '', references: [], options: { model: 'demo', effort: 'medium', profile: 'read-only' } }
}

/** Die Sessions je Zustand. Der Schlüssel ist der Name des Zustands im Panel. */
export const sessionIds: Record<string, string> = {
  antwort: '6f1d2c3b-0a4e-4f5a-8b6c-7d8e9f0a1b01',
  laeuft: '6f1d2c3b-0a4e-4f5a-8b6c-7d8e9f0a1b02',
  rueckfrage: '6f1d2c3b-0a4e-4f5a-8b6c-7d8e9f0a1b03',
  freigabe: '6f1d2c3b-0a4e-4f5a-8b6c-7d8e9f0a1b04',
  warteschlange: '6f1d2c3b-0a4e-4f5a-8b6c-7d8e9f0a1b05',
  entwurf: '6f1d2c3b-0a4e-4f5a-8b6c-7d8e9f0a1b06',
  leer: '6f1d2c3b-0a4e-4f5a-8b6c-7d8e9f0a1b07',
  beendet: '6f1d2c3b-0a4e-4f5a-8b6c-7d8e9f0a1b08'
}

export function nativeDaten(optionen: Optionen): ClickdummyData {
  return (sample) => {
    const { last = false, langeNamen = false, ohneSkills = false } = optionen
    const sessions = new Map<string, Laufend & { s: Session }>()
    const pending = new Map<string, () => void>()
    const verlauf = last ? [...antworten, ...antworten, ...antworten, ...antworten] : antworten
    const [erster] = antworten as [Lauf, ...Lauf[]]

    function add(name: string, build: (s: Session) => SavedDraft | void) {
      const s = session(sample, sessionIds[name] ?? name, { titel: name })
      const draft = build(s) ?? undefined
      const id = s.value.snapshot.sessionId
      sessions.set(id, { s, value: s.value, draft, weiter: pending.get(id) })
      return s
    }

    add('antwort', (s) => verlauf.forEach((lauf) => finished(s, lauf, langeNamen)))
    add('leer', () => undefined)
    add('laeuft', (s) => {
      verlauf.slice(0, 2).forEach((lauf) => finished(s, lauf, langeNamen))
      const turn = s.begin('Ergänze einen Test für die Wiederanmeldung nach einem Neustart.')
      s.record(turn, { kind: 'started', config })
      s.record(turn, {
        kind: 'tool',
        tool: {
          actionId: 'lesen',
          action: 'read',
          status: 'completed',
          provenance: 'observed',
          target: langeNamen ? langeDateien[0] : 'src/auth/restore.ts'
        }
      })
      s.record(turn, {
        kind: 'tool',
        tool: { actionId: 'test', action: 'command', status: 'running', provenance: 'observed', target: 'npm test -- restore' }
      })
      s.record(turn, { kind: 'text-delta', text: 'Ich lese zuerst, wie die App das Konto nach dem Start wiederherstellt. ' })
      const test = { actionId: 'test', action: 'command', provenance: 'observed', target: 'npm test -- restore' }
      laufend(s, () =>
        stream(s, turn, fortsetzung, () =>
          s.record(turn, { kind: 'tool', tool: { ...test, status: 'completed', exitCode: 0 } }, true)
        )
      )
    })
    add('rueckfrage', (s) => {
      finished(s, erster, langeNamen)
      const turn = s.begin('Räume die Anmeldung auf.')
      s.record(turn, { kind: 'started', config })
      s.record(turn, { kind: 'text-delta', text: 'Es gibt zwei Anmeldewege, die sich überschneiden.' })
      s.record(turn, {
        kind: 'requested',
        request: {
          kind: 'question',
          actionId: 'frage',
          requestId: 'frage-1',
          subject: 'Welchen Anmeldeweg soll ich behalten?',
          choices: ['Browser-Anmeldung', 'Gerätecode', 'Beide']
        }
      })
    })
    add('freigabe', (s) => {
      finished(s, erster, langeNamen)
      const turn = s.begin('Führe die Tests der Anmeldung aus.')
      s.record(turn, { kind: 'started', config: approvalConfig })
      s.record(turn, { kind: 'text-delta', text: 'Ich führe die Tests der Anmeldung aus.' })
      s.record(turn, {
        kind: 'requested',
        request: { kind: 'command', actionId: 'test', requestId: 'freigabe-1', subject: 'npm test -- src/auth' }
      })
    })
    add('warteschlange', (s) => {
      finished(s, erster, langeNamen)
      const turn = s.begin('Prüfe alle Aufrufe von restoreSession.')
      s.record(turn, { kind: 'started', config })
      s.record(turn, { kind: 'text-delta', text: 'Ich suche die Aufrufe im Projekt. ' })
      const items = last
        ? Array.from({ length: 10 }, (_, index) => queued(index, `Nachricht ${index + 1} in der Warteschlange`))
        : [
            queued(1, 'Danach bitte auch den Abmeldeweg prüfen.'),
            queued(2, 'Und fasse die Änderungen am Ende in drei Punkten zusammen.')
          ]
      return v.parse(savedDraft, { revision: 'r1', quote: '', references: [], text: '', items })
    })
    add('entwurf', (s) => {
      verlauf.slice(0, 2).forEach((lauf) => finished(s, lauf, langeNamen))
      const names = langeNamen ? langeDateien : dateien
      const many = Array.from({ length: 12 }, (_, index) => `src/auth/schritt-${String(index + 1).padStart(2, '0')}.ts`)
      const files = (last ? many : names.slice(0, 2)).map((entry) => ({ kind: 'file', entry }))
      return v.parse(savedDraft, {
        revision: 'r1',
        quote: 'Der Browser bestätigt die Anmeldung.',
        references: [...files, { kind: 'lines', entry: names[0], from: 12, to: 28 }, { kind: 'skill', id: 'review' }],
        text: 'Prüfe diese Stellen auf doppelte Anmeldungen und schlage eine Korrektur vor.',
        items: []
      })
    })
    add('beendet', (s) => {
      verlauf.slice(0, 2).forEach((lauf) => finished(s, lauf, langeNamen))
      s.close()
    })

    const entry = (sessionId: string) => sessions.get(sessionId)
    function laufend(s: Session, weiter: () => void) {
      pending.set(s.value.snapshot.sessionId, weiter)
    }
    sample.answer(native.snapshot, (sessionId) => {
      const found = entry(sessionId)
      if (!found) return { reason: 'session-not-found' as const }
      const weiter = found.weiter
      found.weiter = undefined
      if (weiter) setTimeout(weiter, 800)
      return { value: { ...found.value, ...(found.draft ? { draft: found.draft } : {}) } }
    })
    sample.answer(native.replay, ({ sessionId }) => {
      const found = entry(sessionId)
      return found ? { value: found.value } : { reason: 'session-not-found' as const }
    })
    sample.answer(native.saveDraft, ({ sessionId, draft }) => {
      const found = entry(sessionId)
      if (found) found.draft = draft
      return { value: true }
    })
    sample.answer(native.start, ({ sessionId, prompt, references, commandId }) => {
      const found = entry(sessionId)
      if (!found) return { reason: 'session-not-found' as const }
      const turn = found.s.begin(prompt, references ?? [], commandId)
      found.s.record(turn, { kind: 'started', config })
      setTimeout(() => stream(found.s, turn, neueAntwort), 300)
      return { value: found.value }
    })
    sample.answer(native.answer, ({ sessionId, requestId, actionId, decision }) => {
      const found = entry(sessionId)
      const turn = found?.value.history.at(-1)
      if (!found || !turn) return { reason: 'wrong-request' }
      found.s.record(turn, { kind: 'resolved', decision, requestId, actionId }, true)
      setTimeout(() => stream(found.s, turn, 'Danke. Ich mache mit dieser Entscheidung weiter und melde mich mit dem Ergebnis.'), 300)
      return { value: true }
    })
    sample.answer(native.interrupt, ({ sessionId }) => {
      const found = entry(sessionId)
      const turn = found?.value.history.at(-1)
      if (!found || !turn || found.value.snapshot.phase !== 'active') return { reason: 'wrong-run' }
      found.s.record(turn, { kind: 'interrupted' }, true)
      return { value: true }
    })
    sample.answer(native.resume, (sessionId) => {
      const found = entry(sessionId)
      if (!found) return { reason: 'session-not-found' as const }
      found.value.snapshot = v.parse(conversation.entries.snapshot, { ...found.value.snapshot, phase: 'free' })
      return { value: found.value }
    })
    sample.answer(native.gitStatus, () => ({ reason: 'unavailable' as const }))
    sample.answer(native.inventory, () => ({ reason: 'unsupported' as const }))
    sample.answer(native.steer, ({ sessionId, text }) => {
      const found = entry(sessionId)
      const turn = found?.value.history.at(-1)
      if (!found || !turn) return { reason: 'wrong-run' }
      found.s.record(turn, { kind: 'steered', text }, true)
      return { value: true }
    })
    sample.answer(native.files, () => ({
      value: v.parse(v.array(filledEntry), [...(langeNamen ? langeDateien : []), ...dateien])
    }))
    sample.answer(native.skills, () => (ohneSkills ? { reason: 'unsupported' } : { value: ['review', 'commit', 'test'] }))
    sample.answer(native.connection, () => ({
      state: 'ready',
      subscription: true,
      accountId: v.parse(accountId, 'demo')
    }))
    sample.answer(native.folders, () => ({ value: [{ key: 'root', path: v.parse(configSchema, config).cwd, busy: false }] }))
    sample.answer(native.team, () => ({ value: { members: [] } }))
    sample.answer(native.changes, () => ({ value: { cwd: v.parse(configSchema, config).cwd, partial: false, turns: [], files: [] } }))
    sample.answer(native.capabilities, () => ({
      value: {
        version: '1',
        models: [
          { id: 'demo', efforts: ['low', 'medium', 'high'], defaultEffort: 'medium', images: true },
          { id: 'kompakt', efforts: ['low', 'medium'], defaultEffort: 'low', images: false }
        ],
        profiles: ['read-only', 'approval'],
        features: {
          stream: 'confirmed',
          references: 'confirmed',
          steer: 'confirmed',
          skills: ohneSkills ? 'unsupported' : 'confirmed',
          attachments: 'confirmed',
          sandbox: 'confirmed',
          'file-approval': 'confirmed',
          'command-approval': 'confirmed'
        }
      }
    }))
  }
}
