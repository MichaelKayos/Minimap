import { describe, expect, it } from 'vitest'
import {
  attachBuild, continueWith, currentStep, fail, finish, isComplete, isSlow, reach, shownSteps, startBuild,
  startClock, stepDuration, stepLabel, stepLine, typeAhead, type Build, type StepState
} from './start-steps'

const states = (build: Build): Record<string, StepState> =>
  Object.fromEntries(build.steps.map((step) => [step.key, step.state]))

describe('Aufbau einer neuen Session', () => {
  it('beginnt mit dem Startordner, der Rest ist offen', () => {
    expect(states(startBuild(0))).toEqual({
      folder: 'running', started: 'open', found: 'open', connecting: 'open', drawing: 'open'
    })
  })

  it('jeder Schritt macht die davor fertig und geht nie zurück', () => {
    let build = reach(startBuild(0), 'started', 100)
    build = reach(build, 'connecting', 2_500)
    expect(states(build)).toEqual({
      folder: 'done', started: 'done', found: 'done', connecting: 'running', drawing: 'open'
    })
    expect(reach(build, 'started', 3_000)).toBe(build)
  })

  it('ist fertig, wenn das Bild steht', () => {
    const build = finish(reach(startBuild(0), 'drawing', 100), 200)
    expect(isComplete(build)).toBe(true)
  })

  it('der laufende Schritt scheitert mit Meldung, danach bewegt sich nichts mehr', () => {
    const build = fail(reach(startBuild(0), 'started', 100), 'Workspace not trusted', 300)
    expect(states(build).started).toBe('failed')
    expect(currentStep(build)?.key).toBe('started')
    expect(build.failure).toBe('Workspace not trusted')
    expect(reach(build, 'found', 400)).toBe(build)
    expect(isComplete(finish(build, 500))).toBe(false)
  })
})

describe('Start und ein schon laufendes Terminal', () => {
  const started = { ...reach(startBuild(0), 'found', 100), typed: 'hallo' }

  it('setzt die Schritte des Starts mit dem Stand des Terminals fort und behält das Getippte', () => {
    const attach = reach(attachBuild(50), 'drawing', 80)
    const merged = continueWith(started, attach, 200)
    expect(states(merged)).toEqual({
      folder: 'done', started: 'done', found: 'done', connecting: 'done', drawing: 'running'
    })
    expect(merged.fresh).toBe(true)
    expect(merged.typed).toBe('hallo')
  })

  it('ist fertig, wenn das Bild des Terminals schon stand', () => {
    const merged = continueWith(started, finish(attachBuild(50), 80), 200)
    expect(isComplete(merged)).toBe(true)
    expect(merged.typed).toBe('hallo')
  })

  it('ohne Terminal: Es wird verbunden', () => {
    expect(states(continueWith(started, undefined, 200)).connecting).toBe('running')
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
  const key = (k: string, mods: Partial<{ ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) =>
    ({ key: k, ctrlKey: false, altKey: false, metaKey: false, ...mods })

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
})
