import { describe, expect, it } from 'vitest'
import {
  addOutput,
  ask,
  runSetup,
  showsOutput,
  startAnyway,
  attachBuild,
  continueWith,
  currentStep,
  fail,
  finish,
  isComplete,
  isShown,
  isSlow,
  reach,
  shownSteps,
  startBuild,
  startClock,
  stepDuration,
  stepLabel,
  stepLine,
  typeAhead,
  type Build,
  type StepState,
  addTyped,
  earlyInput,
  isPasteKey,
  routeInput,
  typeAheadKeysFor
} from '@src/renderer/src/sessions/start-steps'

const states = (build: Build): Record<string, StepState> =>
  Object.fromEntries(build.steps.map((step) => [step.key, step.state]))

describe('Aufbau einer neuen Session', () => {
  it('beginnt mit dem Startordner, der Rest ist offen', () => {
    expect(states(startBuild(0))).toEqual({
      folder: 'running',
      started: 'open',
      found: 'open',
      connecting: 'open',
      drawing: 'open'
    })
  })

  it('jeder Schritt macht die davor fertig und geht nie zurück', () => {
    let build = reach(startBuild(0), 'started', 100)
    build = reach(build, 'connecting', 2_500)
    expect(states(build)).toEqual({
      folder: 'done',
      started: 'done',
      found: 'done',
      connecting: 'running',
      drawing: 'open'
    })
    expect(reach(build, 'started', 3_000)).toBe(build)
  })

  it('ist fertig, wenn das Bild steht', () => {
    const build = finish(reach(startBuild(0), 'drawing', 100), 200)
    expect(isComplete(build)).toBe(true)
  })

  it('der laufende Schritt scheitert mit Meldung, danach bewegt sich nichts mehr', () => {
    const build = fail(reach(startBuild(0), 'started', 100), 'Workspace not trusted', 300)
    expect(states(build)['started']).toBe('failed')
    expect(currentStep(build)?.key).toBe('started')
    expect(build.failure).toBe('Workspace not trusted')
    expect(reach(build, 'found', 400)).toBe(build)
    expect(isComplete(finish(build, 500))).toBe(false)
  })

  it('ein neuer Worktree beginnt mit „Worktree wird angelegt“; scheitert er, steht dieser Schritt gescheitert da', () => {
    const build = startBuild(0, { worktree: { kind: 'new' } })
    expect(Object.keys(states(build))).toEqual([
      'worktree',
      'copying',
      'folder',
      'started',
      'found',
      'connecting',
      'drawing'
    ])
    expect(stepLine(build)).toBe('Worktree wird angelegt …')
    expect(states(reach(build, 'started', 100))).toMatchObject({ worktree: 'done', folder: 'done' })
    const failed = fail(build, 'Der Worktree wurde nicht angelegt: Zeitlimit überschritten.', 300)
    expect(stepLine(failed)).toBe('Worktree konnte nicht angelegt werden')
  })

  it('in einem vorhandenen Worktree kein Schritt dafür', () => {
    expect(states(startBuild(0, { worktree: { kind: 'existing' } }))).not.toHaveProperty('worktree')
  })
})

describe('Vorbereitung eines neuen Worktrees (worktree-management/06)', () => {
  const prepared = () => startBuild(0, { worktree: { kind: 'new', prepares: true } })

  it('mit Befehlen: anlegen, kopieren, vorbereiten', () => {
    expect(Object.keys(states(prepared())).slice(0, 4)).toEqual(['worktree', 'copying', 'setup', 'folder'])
    expect(stepLine(reach(prepared(), 'copying', 10))).toBe('Dateien werden kopiert …')
    expect(stepLine(reach(prepared(), 'setup', 10))).toBe('Worktree wird vorbereitet …')
  })

  it('ohne Befehle kein Schritt „Worktree wird vorbereitet“', () => {
    expect(states(startBuild(0, { worktree: { kind: 'new' } }))).not.toHaveProperty('setup')
  })

  it('die Ausgabe sammelt sich und lässt sich aufklappen, sobald die Vorbereitung läuft', () => {
    const running = addOutput(addOutput(reach(prepared(), 'setup', 10), '> npm ci\n'), 'added 3\n')
    expect(running.output).toBe('> npm ci\nadded 3\n')
    const setup = running.steps.find((step) => step.key === 'setup')!
    expect(showsOutput(setup, running)).toBe(true)
    expect(showsOutput(setup, { output: '' })).toBe(false)
    expect(showsOutput({ key: 'setup', state: 'open' }, running)).toBe(false)
    expect(showsOutput({ key: 'folder', state: 'running' }, running)).toBe(false)
  })

  it('eine lange Vorbereitung gilt nicht als „dauert länger als üblich“; danach zählt es von vorn', () => {
    expect(isSlow(reach(prepared(), 'setup', 10), 60_000)).toBe(false)
    const after = reach(reach(prepared(), 'setup', 10), 'folder', 60_000)
    expect(isSlow(after, 61_000)).toBe(false)
    expect(isSlow(after, 69_000)).toBe(true)
    // Ohne Vorbereitung zählt es ab dem Klick.
    expect(isSlow(reach(startBuild(0), 'started', 10), 9_000)).toBe(true)
  })

  it('nach „Trotzdem starten“ zählt es ab dem Klick darauf', () => {
    const failed = fail(reach(prepared(), 'setup', 10), 'kaputt', 50)
    const anyway = startAnyway(failed, 120_000)
    expect(isSlow(anyway, 121_000)).toBe(false)
  })

  it('behält nur das Ende der Ausgabe', () => {
    expect(addOutput(addOutput(prepared(), 'abc', 4), 'def', 4).output).toBe('cdef')
  })

  it('„Trotzdem starten“: der gescheiterte Schritt gilt als übergangen, weiter geht es beim Startordner', () => {
    const failed = fail(addOutput(reach(prepared(), 'setup', 10), 'npm error\n'), '„npm ci“ endete mit Code 1.', 50)
    expect(stepLine(failed)).toBe('Worktree konnte nicht vorbereitet werden')
    const anyway = startAnyway(failed, 60)
    expect(states(anyway)).toMatchObject({ worktree: 'done', copying: 'done', setup: 'skipped', folder: 'running' })
    expect(anyway.failure).toBeUndefined()
    expect(anyway.output).toBe('npm error\n')
    expect(stepLabel({ key: 'setup', state: 'skipped' }, anyway)).toBe('Worktree konnte nicht vorbereitet werden')
    expect(isComplete(finish(anyway, 100))).toBe(true)
    expect(states(finish(anyway, 100))['setup']).toBe('skipped')
  })

  it('scheitert schon das Kopieren, gilt auch die Vorbereitung danach als übergangen', () => {
    const anyway = startAnyway(fail(reach(prepared(), 'copying', 10), 'Nicht kopiert: .env.', 20), 30)
    expect(states(anyway)).toMatchObject({ copying: 'skipped', setup: 'skipped', folder: 'running' })
  })

  it('nach einem anderen Scheitern gibt es kein „Trotzdem starten“', () => {
    const failed = fail(prepared(), 'Der Worktree wurde nicht angelegt: Git fehlt.', 10)
    expect(startAnyway(failed, 20)).toBe(failed)
  })
})

describe('Vorbereitung nach dem Stand des Worktrees (worktree-management/06)', () => {
  it('beginnt sie ohne Vorhersage, steht „Worktree wird vorbereitet“ vor dem Startordner', () => {
    const unpredicted = reach(reach(startBuild(0, { worktree: { kind: 'new' } }), 'copying', 5), 'setup', 10)
    expect(Object.keys(states(unpredicted)).slice(0, 4)).toEqual(['worktree', 'copying', 'setup', 'folder'])
    expect(states(unpredicted)).toMatchObject({ copying: 'done', setup: 'running', folder: 'open' })
  })

  it('kommt sie trotz Vorhersage nicht, steht sie nicht als „Worktree vorbereitet“ da', () => {
    const predicted = startBuild(0, { worktree: { kind: 'new', prepares: true } })
    const skipped = reach(reach(predicted, 'copying', 5), 'folder', 10)
    expect(states(skipped)).not.toHaveProperty('setup')
    expect(states(skipped)).toMatchObject({ copying: 'done', folder: 'running' })
  })
})

describe('Vorbereitung nur nach Zustimmung (Q34)', () => {
  const asked = () =>
    ask(reach(startBuild(0, { worktree: { kind: 'new', prepares: true } }), 'setup', 10), ['npm ci', 'npm run gen'], 20)

  it('der Schritt wartet auf den Nutzer, die Befehle stehen zeilenweise darunter', () => {
    const build = asked()
    expect(states(build)).toMatchObject({ copying: 'done', setup: 'asking', folder: 'open' })
    expect(build.failure).toBe('npm ci\nnpm run gen')
    expect(stepLine(build)).toBe('Befehle der Vorbereitung ausführen?')
    expect(currentStep(build)?.key).toBe('setup')
    expect(isSlow(build, 60_000)).toBe(false)
  })

  it('auch ohne Vorhersage fragt der Schritt', () => {
    const build = ask(reach(startBuild(0, { worktree: { kind: 'new' } }), 'copying', 5), ['npm ci'], 10)
    expect(states(build)).toMatchObject({ setup: 'asking' })
  })

  it('„Ausführen“: der Schritt läuft wieder, ohne Fehler', () => {
    const running = runSetup(asked(), 30)
    expect(states(running)).toMatchObject({ setup: 'running' })
    expect(running.failure).toBeUndefined()
    expect(
      stepDuration(
        running.steps.find((step) => step.key === 'setup')!,
        30
      )
    ).toBeUndefined()
  })

  it('„Ohne Vorbereitung starten“: der Schritt gilt als übergangen, ohne „konnte nicht“', () => {
    const declined = startAnyway(asked(), 30)
    expect(states(declined)).toMatchObject({ setup: 'declined', folder: 'running' })
    expect(stepLabel({ key: 'setup', state: 'declined' }, declined)).toBe('Ohne Vorbereitung gestartet')
    expect(isComplete(finish(declined, 100))).toBe(true)
  })
})

describe('Start und ein schon laufendes Terminal', () => {
  const started = { ...reach(startBuild(0), 'found', 100), typed: 'hallo' }

  it('setzt die Schritte des Starts mit dem Stand des Terminals fort und behält das Getippte', () => {
    const attach = reach(attachBuild(50), 'drawing', 80)
    const merged = continueWith(started, attach, 200)
    expect(states(merged)).toEqual({
      folder: 'done',
      started: 'done',
      found: 'done',
      connecting: 'done',
      drawing: 'running'
    })
    expect(merged.fresh).toBe(true)
    expect(merged.typed).toBe('hallo')
  })

  it.each([false, true])('behält die Neustartsperre des früher angehängten Terminals (Bild da: %s)', (shown) => {
    const attach = attachBuild(50)
    const blocked = { ...(shown ? finish(attach, 80) : attach), restartBlocked: true as const }
    const merged = continueWith(started, blocked, 200)
    expect(merged.restartBlocked).toBe(true)
    expect(isComplete(merged)).toBe(shown)
  })

  it('ist fertig, wenn das Bild des Terminals schon stand', () => {
    const merged = continueWith(started, finish(attachBuild(50), 80), 200)
    expect(isComplete(merged)).toBe(true)
    expect(merged.typed).toBe('hallo')
  })

  it('ohne Terminal: Es wird verbunden', () => {
    expect(states(continueWith(started, undefined, 200))['connecting']).toBe('running')
  })
})

describe('Was zu sehen ist', () => {
  it('alle Zeilen stehen von Anfang an, keine kommt oder geht (T6)', () => {
    const keys = (build: Build): string[] => shownSteps(build).map(({ key }) => key)
    const all = ['folder', 'started', 'found', 'connecting', 'drawing']
    expect(keys(startBuild(0))).toEqual(all)
    expect(keys(reach(reach(startBuild(0), 'found', 100), 'connecting', 150))).toEqual(all)
    expect(keys(finish(startBuild(0), 200))).toEqual(all)
  })

  it('der Schritt nennt sich laufend, fertig oder gescheitert', () => {
    const build = reach(startBuild(0), 'started', 100)
    expect(stepLabel(build.steps[0]!, build)).toBe('Startordner geprüft')
    expect(stepLabel(build.steps[1]!, build)).toBe('Session wird gestartet')
    expect(stepLabel(build.steps[2]!, build)).toBe('Session wird gesucht')
    expect(stepLine(build)).toBe('Session wird gestartet …')
    const failed = fail(build, 'kaputt', 200)
    expect(stepLine(failed)).toBe('Session konnte nicht gestartet werden')
    expect(stepLabel(finish(startBuild(0), 300).steps[4]!, build)).toBe('Bereit')
  })

  it('wartet claude auf den Hintergrund-Dienst, sagt das der Schritt „Claude Code wird geladen“', () => {
    const build = { ...reach(startBuild(0), 'drawing', 100), service: true }
    expect(stepLine(build)).toBe('Hintergrund-Dienst startet …')
  })

  it('die Uhr eines wartenden Schritts beginnt erst mit seinem Zug', () => {
    let build = reach(attachBuild(0), 'connecting', 0)
    build = startClock(build, 'connecting', 5_000)
    expect(stepDuration(build.steps[0]!, 5_900)).toBeUndefined()
    expect(stepDuration(build.steps[0]!, 6_500)).toBe('1,5 s')
  })

  it('die Dauer erst ab 1 s, mit Komma', () => {
    const build = reach(startBuild(0), 'started', 100)
    const [folder, started] = build.steps
    expect(stepDuration(started!, 1_100)).toBeUndefined()
    expect(stepDuration(started!, 2_500)).toBe('2,4 s')
    expect(stepDuration(folder!, 9_000)).toBeUndefined()
    expect(stepDuration(build.steps[2]!, 9_000)).toBeUndefined()
  })

  it('„dauert länger“ nach 8 s seit dem Klick, auch über mehrere Schritte', () => {
    const build = reach(reach(startBuild(0), 'started', 3_000), 'found', 6_000)
    expect(isSlow(build, 8_000)).toBe(false)
    expect(isSlow(build, 8_001)).toBe(true)
    expect(isSlow(finish(build, 8_500), 9_000)).toBe(false)
  })

  it('Öffnen zeigt nur die beiden Schritte des Terminals, Wecken benennt den zweiten um', () => {
    let build = attachBuild(0)
    expect(build.steps.map(({ key }) => key)).toEqual(['connecting', 'drawing'])
    build = { ...reach(build, 'drawing', 50), waking: true }
    expect(stepLabel(build.steps[1]!, build)).toBe('Session wird geweckt')
    expect(stepLabel(build.steps[0]!, build)).toBe('Terminal verbunden')
  })
})

describe('Vor dem ersten Bild tippen', () => {
  const key = (k: string, mods: Partial<{ ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) => ({
    key: k,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    ...mods
  })

  it('sammelt Zeichen und Enter, Rücktaste löscht, Esc und Kürzel nicht', () => {
    let typed = ''
    for (const k of ['h', 'i', 'Backspace', 'ä', 'Enter', 'Escape', 'Shift', 'F5']) typed = typeAhead(typed, key(k))
    expect(typed).toBe('hä\n')
    expect(typeAhead(typed, key('v', { ctrlKey: true }))).toBe(typed)
    expect(typeAhead(typed, key('v', { metaKey: true }))).toBe(typed)
  })

  it('AltGr (Strg+Alt) gibt Zeichen wie @ und €', () => {
    expect(typeAhead('', key('@', { ctrlKey: true, altKey: true }))).toBe('@')
    expect(typeAhead('', key('€', { ctrlKey: true, altKey: true }))).toBe('€')
  })

  it('unter macOS zählen Zeichen mit Wahltaste, sonst nicht', () => {
    const mac = typeAheadKeysFor({ id: 'darwin' })
    const windows = typeAheadKeysFor({ id: 'win32' })
    for (const sign of ['@', '[', ']', '{', '}', '|']) {
      expect(typeAhead('', key(sign, { altKey: true }), mac)).toBe(sign)
      expect(typeAhead('', key(sign, { altKey: true }), windows)).toBe('')
    }
    expect(typeAhead('', key('v', { metaKey: true }), mac)).toBe('')
  })

  it('Einfügen: Strg+V, unter macOS Cmd+V', () => {
    expect(isPasteKey(key('v', { ctrlKey: true }), typeAheadKeysFor({ id: 'win32' }))).toBe(true)
    expect(isPasteKey(key('V', { ctrlKey: true }), typeAheadKeysFor({ id: 'win32' }))).toBe(true)
    expect(isPasteKey(key('v', { metaKey: true }), typeAheadKeysFor({ id: 'win32' }))).toBe(false)
    expect(isPasteKey(key('v', { metaKey: true }), typeAheadKeysFor({ id: 'darwin' }))).toBe(true)
    expect(isPasteKey(key('v', { ctrlKey: true }), typeAheadKeysFor({ id: 'darwin' }))).toBe(false)
    expect(isPasteKey(key('v', { ctrlKey: true, altKey: true }), typeAheadKeysFor({ id: 'win32' }))).toBe(false)
  })

  it('Eingefügtes kommt in den Puffer, mit Zeilen, ohne Steuerzeichen', () => {
    expect(addTyped('a', 'eins\r\nzwei\rdrei\n\u0007\u001b[31mvier\tfünf')).toBe('aeins\nzwei\ndrei\n[31mvier\tfünf')
  })
})

describe('Eingabe ins Terminal vor dem ersten Bild', () => {
  const run = (inputs: string[]): { typed: string; sent: string[] } => {
    let typed = ''
    const sent: string[] = []
    for (const data of inputs) {
      const next = earlyInput(typed, data)
      typed = next.typed
      if (next.send) sent.push(next.send)
    }
    return { typed, sent }
  }

  it('nur Antworten des Terminals gehen sofort durch: DA, DSR, Fokus, Farben', () => {
    const answers = [
      '\u001b[?1;2c',
      '\u001b[>0;276;0c',
      '\u001b[12;40R',
      '\u001b[0n',
      '\u001b[I',
      '\u001b[O',
      '\u001b]11;rgb:1111/1111/1111\u0007',
      '\u001b[?2026;2$y'
    ]
    expect(run(answers)).toEqual({ typed: '', sent: answers })
  })

  it('Pfeiltasten und Esc fallen weg, die Reihenfolge des Rests bleibt', () => {
    expect(run(['a', '\u001b[D', 'b', '\u001b', 'c', '\u001bOA', 'd'])).toEqual({ typed: 'abcd', sent: [] })
  })

  it('Rücktaste löscht im Puffer, Enter wird Zeile, andere Steuerzeichen fallen weg', () => {
    // `hä`, Rücktaste → `h`, `llo`, Enter, Strg+C fällt weg, Rücktaste nimmt die Zeile, `x`.
    expect(run(['hä', '\u007f', 'llo', '\r', '\u0003', '\u0008', 'x'])).toEqual({ typed: 'hllox', sent: [] })
  })

  it('nach dem ersten Bild geht alles unverändert durch, auch Tasten von macOS', () => {
    // Wahltaste-Zeichen, Option+Pfeil (Wort zurück), Esc, Rücktaste, Strg+C, Eingefügtes.
    for (const data of ['@', '\u001bb', '\u001b', '\u007f', '\u0003', '\u001b[200~eins\rzwei\u001b[201~', '\r']) {
      expect(routeInput(true, 'bleibt', data)).toEqual({ typed: 'bleibt', send: data })
    }
  })

  it('Eingefügtes, auch als Bracketed Paste, mit mehreren Zeilen', () => {
    expect(run(['vor ', '\u001b[200~eins\r\nzwei\u001b[201~', ' nach'])).toEqual({
      typed: 'vor eins\nzwei nach',
      sent: []
    })
    expect(run(['eins\rzwei'])).toEqual({ typed: 'eins\nzwei', sent: [] })
  })
})

describe('Wann das Terminal einer Session zu sehen ist (infrastructure/27)', () => {
  it('ohne Aufbau gleich, sonst erst mit dem letzten Schritt; ein gesperrter Neustart ändert daran nichts', () => {
    expect(isShown(undefined)).toBe(true)
    expect(isShown(attachBuild(0))).toBe(false)
    expect(isShown(finish(attachBuild(0), 10))).toBe(true)
    expect(isShown({ ...finish(attachBuild(0), 10), restartBlocked: true })).toBe(true)
  })
})
