import { link, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { tryFileSymlink } from '@tests/file-symlink'
import { decisions } from '@src/main/adapters/claude-native/decisions'
import { pathPlatformFor } from '@src/shared/path-containment'
import { providerAnswer, nativeStart } from '@src/shared/sessions/native-provider'

type Update = Parameters<Parameters<typeof decisions>[1]>[0]
type Card = Extract<Update, { kind: 'requested' }>['request']
const run = { sessionId: 'a502d1e5-f2ec-4d09-9f67-ee0db2f8f028', runId: 'run' }
const requestId = 'request'
const actionId = 'action'
const writeFileInput = { file_path: 'bericht.md', content: 'Erste Zeile\nZweite Zeile' }
const single = {
  question: 'Welches Format?',
  options: [{ label: 'Text', description: 'Ohne Formatierung' }, { label: 'Markdown' }]
}
const cancel = { type: 'control_cancel_request', request_id: requestId }
it('bestätigt eine vor der Ordnerprüfung erledigte Anfrage nicht als freigegeben', async () => {
  const channel = setup()
  const { card, updates, write } = channel
  channel.control(request('Write', writeFileInput))
  const result = channel.answer(answer(card(), 'approve'))
  channel.settled(actionId)
  expect(await result).toEqual({ reason: 'wrong-request' })
  expect(updates.at(-1)).toMatchObject({ kind: 'resolved', decision: 'unknown' })
  expect(write).not.toHaveBeenCalled()
})
let root: string
let cwd: string

beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'minimap-entscheidungen-')))
  cwd = join(root, 'Projekt mit Umlaut ä')
  await mkdir(cwd)
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

function request(name: string, input: unknown, id = requestId, action = actionId) {
  return {
    type: 'control_request',
    request_id: id,
    request: { subtype: 'can_use_tool', tool_use_id: action, tool_name: name, input }
  }
}

function answer(card: Card, decision: 'approve' | 'deny' | 'reply', text?: string) {
  const { requestId, actionId, subject } = card
  return parse(providerAnswer, {
    ...run,
    requestId,
    actionId,
    subject,
    decision,
    ...(text === undefined ? {} : { text })
  })
}

function setup(profile = 'approval', shell = false) {
  const input = parse(nativeStart, {
    ...run,
    config: { cwd, model: 'sonnet', effort: null, profile, ...(shell ? { shell: true } : {}) },
    references: [],
    prompt: 'Prüfen'
  })
  const updates: Update[] = []
  const stop = vi.fn()
  const write = vi.fn((_line: string | null) => true)
  const channel = decisions(input, (change) => updates.push(change), stop, pathPlatformFor(process.platform))
  channel.onInput(write)
  function card() {
    const change = updates.at(-1)
    if (change?.kind !== 'requested') throw Error('Anfrage fehlt')
    return change.request
  }
  function response() {
    const line = write.mock.calls.at(-1)?.[0]
    if (!line) throw Error('Antwort fehlt')
    expect(line.split('\n')).toEqual([line.trimEnd(), ''])
    const value: unknown = JSON.parse(line)
    return value
  }
  return { ...channel, stop, write, updates, card, response }
}

function allowed(updatedInput: object) {
  return {
    type: 'control_response',
    response: { subtype: 'success', request_id: requestId, response: { behavior: 'allow', updatedInput } }
  }
}
const denied = {
  type: 'control_response',
  response: { subtype: 'success', request_id: requestId, response: { behavior: 'deny', message: expect.any(String) } }
}

describe('Einmalige Dateifreigaben', () => {
  it('fragt bei identischen Befehlen erneut und übergibt nur den einmalig freigegebenen Aufruf', async () => {
    const channel = setup('approval', true)
    const input = { command: 'npm test', timeout: 60000 }
    channel.control(request('Bash', input))
    expect(channel.card()).toMatchObject({ kind: 'command', subject: 'npm test' })
    const first = answer(channel.card(), 'approve')
    expect(await channel.answer(first)).toEqual({ value: true })
    expect(channel.response()).toEqual(allowed(input))
    channel.settled(actionId)
    channel.control(request('Bash', input, 'two', 'other'))
    expect(await channel.answer(first)).toEqual({ reason: 'wrong-request' })
    expect(await channel.answer(answer(channel.card(), 'deny'))).toEqual({ value: true })
    expect(channel.denied('other')).toBe(true)
    expect(channel.write).toHaveBeenCalledTimes(2)
  })
  it('legt auch einen langen Befehl ganz zur Freigabe vor', async () => {
    const channel = setup('approval', true)
    const input = { command: 'x'.repeat(65_536) }
    channel.control(request('Bash', input))
    expect(await channel.answer(answer(channel.card(), 'approve'))).toEqual({ value: true })
    expect(channel.response()).toEqual(allowed(input))
  })
  it.each([
    { command: 'pwd', run_in_background: true },
    { command: 'pwd', dangerouslyDisableSandbox: true },
    { command: 'pwd', cwd: '/tmp' },
    { command: ' ' },
    { command: 'pwd\u202e' },
    { command: 'x'.repeat(65_537) }
  ])('verweigert verdeckte oder erweiterte Shell-Aufrufe %#', (input) => {
    const channel = setup('approval', true)
    channel.control(request('Bash', input))
    expect(channel.response()).toEqual(denied)
  })
  it('zeigt die vollständige neue Datei, erlaubt genau diese Änderung und wartet auf die Bestätigung', async () => {
    const channel = setup()
    channel.control(request('Write', writeFileInput))
    const file = join(cwd, writeFileInput.file_path)
    const card = channel.card()
    expect(card).toEqual({
      kind: 'file',
      actionId,
      requestId,
      subject: file,
      files: [writeFileInput.file_path],
      change: { operation: 'write', preview: writeFileInput.content }
    })
    expect(channel.write).not.toHaveBeenCalled()
    const approve = answer(card, 'approve')
    const result = channel.answer(approve)
    expect(await channel.answer(approve)).toEqual({ reason: 'wrong-request' })
    expect(await result).toEqual({ value: true })
    expect(channel.response()).toEqual(allowed({ ...writeFileInput, file_path: file }))
    expect(channel.waiting()).toBe(true)
    channel.settled('other')
    expect(channel.updates).toHaveLength(1)
    channel.settled(actionId)
    expect(channel.waiting()).toBe(false)
    expect(channel.updates.at(-1)).toEqual({ kind: 'resolved', requestId, actionId, decision: 'approve' })
    expect(await channel.answer(approve)).toEqual({ reason: 'wrong-request' })
    expect(channel.write).toHaveBeenCalledOnce()
    expect(channel.denied(actionId)).toBe(false)
  })

  it('zeigt jede ersetzte Zeile und die Wirkung von replace_all für eine bestehende Datei', async () => {
    const channel = setup()
    const path = join(cwd, 'datei.txt')
    const input = { file_path: path, old_string: 'Alt\nZwei', new_string: 'Neu\nDrei', replace_all: true }
    await writeFile(path, input.old_string)
    channel.control(request('Edit', input))
    expect(channel.card()).toMatchObject({
      subject: path,
      change: { operation: 'replaceAll', preview: '- Alt\n- Zwei\n+ Neu\n+ Drei' }
    })
    expect(await channel.answer(answer(channel.card(), 'approve'))).toEqual({ value: true })
    expect(channel.response()).toEqual(allowed(input))
  })

  it('bindet die Antwort an Anforderungs-ID, Aktion und sichtbaren Inhalt', async () => {
    const channel = setup()
    channel.control(request('Write', writeFileInput))
    const card = channel.card()
    for (const mismatch of [{ sessionId: 'ef07c88d-a322-46ac-bb25-d8637607069f' }, { runId: 'other' }]) {
      const wrong = parse(providerAnswer, { ...answer(card, 'approve'), ...mismatch })
      expect(await channel.answer(wrong)).toEqual({ reason: 'wrong-run' })
    }
    for (const mismatch of [{ requestId: 'other' }, { actionId: 'other' }, { subject: 'Andere Datei' }]) {
      const wrong = parse(providerAnswer, { ...answer(card, 'approve'), ...mismatch })
      expect(await channel.answer(wrong)).toEqual({ reason: 'wrong-request' })
    }
    expect(await channel.answer(answer(card, 'reply', 'Ja'))).toEqual({ reason: 'invalid-input' })
    expect(channel.write).not.toHaveBeenCalled()
    expect(await channel.answer(answer(card, 'deny'))).toEqual({ value: true })
    expect(channel.response()).toEqual(denied)
    expect(channel.denied(actionId)).toBe(true)
    channel.settled(actionId)
    expect(channel.updates.at(-1)).toMatchObject({ kind: 'resolved', decision: 'deny' })
  })

  it.each([
    ['Lesemodus', 'read-only', 'Write', writeFileInput],
    ['Arbeitsordner ohne Freigabe', 'workspace', 'Write', writeFileInput],
    ['unbekanntes Werkzeug', 'approval', 'Other', {}],
    ['Befehl', 'approval', 'Bash', { command: 'example' }],
    ['zusätzliches Feld', 'approval', 'Write', { ...writeFileInput, extra: true }],
    ['unvollständige Änderung', 'approval', 'Edit', { file_path: 'a.txt', old_string: 'vorher' }],
    ['überlange Vorschau', 'approval', 'Write', { ...writeFileInput, content: 'x'.repeat(262145) }]
  ] as const)('lehnt ohne Rückfrage ab: %s', (_label, profile, name, data) => {
    const channel = setup(profile)
    channel.control(request(name, data))
    expect(channel.response()).toEqual(denied)
    expect(channel.denied(actionId)).toBe(true)
    expect(channel.updates).toHaveLength(0)
    expect(channel.waiting()).toBe(false)
  })

  it.each([
    '../a.txt',
    'unter/../a.txt',
    '.git/config',
    'unter/.CLAUDE/tool',
    '.claude.json',
    '.',
    'a\nb.txt',
    'a\u202eb.txt'
  ])('weist den Dateipfad %j zurück', (file_path) => {
    const channel = setup()
    channel.control(request('Write', { ...writeFileInput, file_path }))
    expect(channel.updates).toEqual([])
    expect(channel.response()).toEqual(denied)
  })

  it('weist ein absolutes Ziel außerhalb des Arbeitsordners zurück', () => {
    const channel = setup()
    channel.control(request('Write', { ...writeFileInput, file_path: join(root, 'außen.txt') }))
    expect(channel.response()).toEqual(denied)
  })

  it.each(['Ordnerverweis', 'Mehrfachverlinkung', 'Ordner', 'fehlender Elternordner'])(
    'prüft das Ziel erst bei Zustimmung erneut: %s',
    async (kind) => {
      const channel = setup()
      const path = join(cwd, 'unter', 'ziel.txt')
      const outside = join(root, 'außen')
      await mkdir(outside)
      channel.control(request('Write', { ...writeFileInput, file_path: path }))
      const approve = answer(channel.card(), 'approve')
      if (kind === 'Ordnerverweis')
        await symlink(outside, join(cwd, 'unter'), process.platform === 'win32' ? 'junction' : 'dir')
      if (kind === 'Mehrfachverlinkung') {
        await mkdir(join(cwd, 'unter'))
        const other = join(outside, 'datei.txt')
        await writeFile(other, 'Bestehend')
        await link(other, path)
      }
      if (kind === 'Ordner') await mkdir(path, { recursive: true })
      await channel.answer(approve)
      expect(channel.response()).toEqual(denied)
      expect(channel.denied(actionId)).toBe(true)
    }
  )

  it('erlaubt keinen zwischen Anzeige und Zustimmung angelegten Datei-Symlink', async ({ skip }) => {
    const channel = setup()
    channel.control(request('Write', writeFileInput))
    const outside = join(root, 'außen.txt')
    await writeFile(outside, 'Bestehend')
    if (!(await tryFileSymlink(outside, join(cwd, writeFileInput.file_path))))
      skip('Datei-Symlinks sind ohne zusätzliche Rechte nicht verfügbar.')
    await channel.answer(answer(channel.card(), 'approve'))
    expect(channel.response()).toEqual(denied)
  })

  it('lässt einen während der Dateiprüfung widerrufenen Auftrag nicht durch', async () => {
    const channel = setup()
    channel.control(request('Write', writeFileInput))
    const pending = channel.answer(answer(channel.card(), 'approve'))
    channel.control(cancel)
    expect(await pending).toEqual({ reason: 'wrong-request' })
    expect(channel.write).not.toHaveBeenCalled()
    expect(channel.updates.at(-1)).toMatchObject({ kind: 'resolved', decision: 'unknown' })
  })
})

describe('Rückfragen im Lesemodus', () => {
  const many = {
    question: 'Welche Bereiche?',
    multiSelect: true,
    options: [{ label: 'Nord' }, { label: 'Süd', description: 'Zweiter Bereich' }]
  }
  const ask = request('AskUserQuestion', { questions: [single, many] })

  it('zeigt die Fragen einzeln und sendet alle Antworten gemeinsam unter der ursprünglichen Kennung', async () => {
    const channel = setup('read-only')
    channel.control(ask)
    const first = channel.card()
    expect(first).toMatchObject({ kind: 'question', requestId, actionId, choices: ['Text', 'Markdown'] })
    expect(first.subject).toContain('Text — Ohne Formatierung')
    expect(await channel.answer(answer(first, 'approve'))).toEqual({ reason: 'unsupported' })
    // Auswahl und eigener Text zusammen, wie das Handy sie schickt (remote-control/21).
    const own = 'Text\n\nOhne Kopfzeile'
    const initial = answer(first, 'reply', own)
    expect(await channel.answer(initial)).toEqual({ value: true })
    expect(channel.write).not.toHaveBeenCalled()
    expect(channel.updates[1]).toEqual({ kind: 'resolved', requestId, actionId, decision: 'reply' })
    const next = channel.card()
    expect(next.requestId).not.toBe(requestId)
    expect(next.actionId).toBe(actionId)
    expect(next.choices).toBeUndefined()
    expect(next.subject).toContain('Nord')
    expect(next.subject).toContain('Süd — Zweiter Bereich')
    expect(await channel.answer(initial)).toEqual({ reason: 'wrong-request' })
    expect(await channel.answer(answer(next, 'reply', '  '))).toEqual({ reason: 'invalid-input' })
    const final = answer(next, 'reply', 'Nord, Süd')
    expect(await channel.answer(final)).toEqual({ value: true })
    expect(channel.response()).toEqual(
      allowed({ questions: [single, many], answers: { [single.question]: own, [many.question]: 'Nord, Süd' } })
    )
    expect(await channel.answer(final)).toEqual({ reason: 'wrong-request' })
    expect(channel.write).toHaveBeenCalledOnce()
    channel.settled(actionId)
    expect(channel.updates.at(-1)).toEqual({ kind: 'resolved', actionId, requestId: next.requestId, decision: 'reply' })
    expect(channel.waiting()).toBe(false)
  })

  it('sendet bei Ablehnung der Folgefrage keine schon eingegebenen Teilantworten', async () => {
    const channel = setup('read-only')
    channel.control(ask)
    await channel.answer(answer(channel.card(), 'reply', 'Text'))
    await channel.answer(answer(channel.card(), 'deny'))
    expect(channel.response()).toEqual(denied)
    expect(channel.denied(actionId)).toBe(true)
    expect(channel.write).toHaveBeenCalledOnce()
  })

  it('verwirft eine ungültige Folgefrage, ohne Teilantworten an die CLI zu senden', async () => {
    const channel = setup('read-only')
    const invalid = { ...many, options: [{ label: 'Doppelt' }, { label: 'Doppelt' }] }
    channel.control(request('AskUserQuestion', { questions: [single, invalid] }))
    expect(await channel.answer(answer(channel.card(), 'reply', 'Text'))).toEqual({ reason: 'invalid-input' })
    expect(channel.write).not.toHaveBeenCalled()
    expect(channel.waiting()).toBe(false)
    expect(channel.stop).toHaveBeenCalledOnce()
  })

  it('löst nur die bestätigte Aktion auf, auch bei mehreren offenen Fragen', async () => {
    const channel = setup('read-only')
    channel.control(ask)
    const first = channel.card()
    channel.control(request('AskUserQuestion', { questions: [single] }, 'second', 'other'))
    const second = channel.card()
    await channel.answer(answer(second, 'reply', 'Markdown'))
    channel.settled(second.actionId)
    expect(channel.updates.at(-1)).toMatchObject({ kind: 'resolved', requestId: 'second', decision: 'reply' })
    expect(channel.waiting()).toBe(true)
    channel.settled(first.actionId)
    expect(channel.updates.at(-1)).toMatchObject({ kind: 'resolved', requestId, decision: 'unknown' })
    expect(channel.waiting()).toBe(false)
  })

  it('ordnet einen Abbruch der ursprünglichen Anfrage auch der aktuellen Folgekarte zu', async () => {
    const channel = setup('read-only')
    channel.control(ask)
    await channel.answer(answer(channel.card(), 'reply', 'Text'))
    const next = channel.card()
    channel.control({ ...cancel, request_id: 'other' })
    expect(channel.waiting()).toBe(true)
    channel.control(cancel)
    expect(channel.updates.at(-1)).toEqual({
      kind: 'resolved',
      requestId: next.requestId,
      actionId,
      decision: 'unknown'
    })
    expect(await channel.answer(answer(next, 'reply', 'Nord'))).toEqual({ reason: 'wrong-request' })
    expect(channel.write).not.toHaveBeenCalled()
    expect(channel.waiting()).toBe(false)
  })

  it.each([
    { questions: [] },
    { questions: [single, single] },
    { questions: [{ ...single, options: [] }] },
    { questions: [{ ...single, options: [{ label: 'X' }, { label: 'X' }] }] },
    { questions: [{ ...single, options: [{ label: 'X', description: 'x'.repeat(4096) }] }] },
    { questions: [{ ...single, multiSelect: 'yes' }] },
    { questions: [{ question: 42 }] }
  ])('weist eine ungültige oder mehrdeutige Frage zurück (Fall %#)', (input) => {
    const channel = setup('read-only')
    channel.control(request('AskUserQuestion', input))
    expect(channel.response()).toEqual(denied)
    expect(channel.updates).toHaveLength(0)
  })
})

describe('Steuernachrichten und Verbindungsende', () => {
  it.each([
    null,
    {},
    { type: 'unknown', request_id: 'x' },
    { type: 'control_request', request_id: '' },
    { type: 'control_request', request_id: 4 }
  ])('bricht bei ungültiger Nachricht ohne Antwort ab (Fall %#)', (data) => {
    const channel = setup()
    channel.control(data)
    expect(channel.stop).toHaveBeenCalledOnce()
    expect(channel.write).not.toHaveBeenCalled()
    expect(channel.updates).toHaveLength(0)
  })

  it('weist ein unbekanntes Anfrageformat mit verwertbarer ID zurück', () => {
    const channel = setup()
    channel.control({ type: 'control_request', request_id: requestId, request: { subtype: 'other' } })
    expect(channel.response()).toEqual(denied)
    expect(channel.updates).toHaveLength(0)
  })

  it.each([
    [requestId, 'other'],
    ['other', actionId]
  ])('stoppt bei doppelter Anfrage oder Aktion (Fall %#)', async (id, action) => {
    const channel = setup()
    channel.control(request('Write', writeFileInput))
    const decision = answer(channel.card(), 'approve')
    channel.control(request('Write', writeFileInput, id, action))
    expect(channel.stop).toHaveBeenCalledOnce()
    expect(channel.waiting()).toBe(false)
    expect(await channel.answer(decision)).toEqual({ reason: 'wrong-request' })
    expect(channel.write).not.toHaveBeenCalled()
  })

  it('verwirft eine nicht übertragene Antwort ohne eine erfolgreiche Freigabe zu melden', async () => {
    const channel = setup()
    channel.control(request('Write', writeFileInput))
    channel.write.mockReturnValue(false)
    expect(await channel.answer(answer(channel.card(), 'approve'))).toEqual({ reason: 'connection-lost' })
    expect(channel.stop).toHaveBeenCalledOnce()
    channel.settled(actionId)
    expect(channel.updates).toHaveLength(1)
    expect(channel.waiting()).toBe(false)
  })

  it('schließt die Eingabe genau einmal und sperrt verspätete Entscheidungen', async () => {
    const channel = setup()
    channel.control(request('Write', writeFileInput))
    const decision = answer(channel.card(), 'approve')
    channel.end()
    channel.end()
    expect(channel.write).toHaveBeenCalledExactlyOnceWith(null)
    expect(await channel.answer(decision)).toEqual({ reason: 'wrong-request' })
  })
})
