// Laufdateien lesen: streng für lauf.json, nachsichtig für die Fachbereiche, und Git nur mit erlaubten Namen.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findRun, readDepartment } from '@scripts/leitstand/dateien.ts'
import { repositoryAt, safePath, safeRef } from '@scripts/leitstand/git.ts'
import { gitIn, runOf, tempFolder, updated, workshop } from './leitstand.testutil.ts'

const [ENTRY] = runOf({ title: 'K', departments: [{ id: 'bau', branch: 'origin/x', file: 'a/bau.json' }] }).departments
const read = (value: object) => readDepartment(ENTRY!, () => JSON.stringify({ updated, ...value }))

describe('lauf.json', () => {
  it('nennt bei jedem Fehler Datei, Feld und was erwartet wird, und schreibt nichts', async () => {
    const wrong = {
      title: 'Kasse',
      staleHours: 'zwei',
      strands: [{ title: 'S', milestones: [{ title: 'M', total: -1 }, { total: 3 }] }],
      packages: [{ id: 'p', review: { verdict: 'ja', commit: 'a' } }]
    }
    const { call, text } = workshop(wrong)
    const { err, exitCode } = await call(['kosten', '5'])
    expect({ lines: err.split('\n'), exitCode }).toEqual({
      exitCode: 1,
      lines: [
        'lauf.json: strands[0].milestones[0].total: erwartet ganze Zahl ab 0, da steht eine Zahl',
        'lauf.json: strands[0].milestones[1].title: fehlt, ist aber nötig',
        'lauf.json: staleHours: erwartet Zahl ab 0, da steht ein anderer Text',
        'lauf.json: packages[0].review.verdict: erwartet „frei“ oder „hält“, da steht ein anderer Text',
        'lauf.json: packages[0].review.commit: erwartet Commit mit mindestens sieben Hexzeichen, da steht ein anderer Text'
      ]
    })
    expect(text()).toBe(JSON.stringify(wrong))
  })

  it('findet die eine Datei des Repositorys und fragt nach, wenn es mehrere oder keine gibt', () => {
    const root = tempFolder()
    expect(() => findRun(root)).toThrow('Keine Laufdatei gefunden')
    for (const area of ['kasse', 'lager']) {
      const folder = join(root, '.scratch', area, 'factory')
      mkdirSync(folder, { recursive: true })
      writeFileSync(join(folder, 'lauf.json'), '{}')
      if (area === 'kasse') expect(findRun(root)).toBe(join(folder, 'lauf.json'))
    }
    expect(() => findRun(root)).toThrow('Mehrere Laufdateien')
  })
})

describe('Datei eines Fachbereichs', () => {
  it('verliert nur den kaputten Teil und sagt, welchen', () => {
    const one = read({
      doing: 7,
      packages: [
        { id: 'a', commit: 5, title: 'A' },
        { title: 'ohne id' },
        { id: 'c', tickets: ['x/1', { id: 'x/2' }] }
      ],
      questions: 'keine',
      neu: { bleibt: true }
    })
    expect(one).toMatchObject({
      problem: undefined,
      packages: [
        { id: 'a', title: 'A' },
        { id: 'c', tickets: ['x/1', { id: 'x/2', merges: [] }] }
      ],
      questions: [],
      neu: { bleibt: true },
      warnings: [
        'bau.json: doing: erwartet Text, da steht eine Zahl',
        'bau.json: packages[0].commit: erwartet Commit mit mindestens sieben Hexzeichen, da steht eine Zahl',
        'bau.json: packages[1].id: fehlt, ist aber nötig',
        'bau.json: questions: erwartet Liste, da steht ein anderer Text'
      ]
    })
  })

  it('kürzt eine lange Liste von Fehlern und glaubt der Datei keine eigenen Warnungen', () => {
    const findings = Array.from({ length: 30 }, () => ({}))
    const one = read({ findings, problem: 'erfunden', warnings: 'erfunden' })
    expect(one).toMatchObject({ problem: undefined, findings: [] })
    expect(one.warnings).toHaveLength(6)
    expect(one.warnings?.at(-1)).toBe('und 25 weitere kaputte Angaben')
  })
})

describe('Eine falsch benannte Liste', () => {
  const says = (field: string, meant: string) =>
    `${field}: Dieses Feld gibt es nicht, sein Inhalt zählt nicht. Gemeint ist wohl „${meant}“`

  it('in der Datei eines Fachbereichs wird gemeldet, ein eigenes Feld nicht', () => {
    const one = read({
      fragen: [{ text: 'Was?' }],
      finding: [{ id: 'K1' }],
      Packages: [{ id: 'p' }],
      checks: [1],
      befunde: []
    })
    expect(one.warnings).toEqual([
      says('bau.json: fragen', 'questions'),
      says('bau.json: finding', 'findings'),
      says('bau.json: Packages', 'packages')
    ])
  })

  it('in lauf.json auch, und „pruefen“ endet mit 1', async () => {
    const { call } = workshop({
      title: 'K',
      summary: { updated },
      stand: 'stand',
      eigenes: [1],
      fragen: [{ text: 'Was?' }],
      strands: [{ title: 'S', meilensteine: [{ title: 'M' }], milestones: [{ title: 'M', ticket: ['k/1'] }] }],
      departments: [{ id: 'bau', updated, befunde: [{ id: 'K1' }] }]
    })
    expect(await call(['pruefen'])).toMatchObject({
      out: [
        says('lauf.json: fragen', 'questions'),
        says('lauf.json: strands[0].meilensteine', 'milestones'),
        says('lauf.json: strands[0].milestones[0].ticket', 'tickets'),
        `bau: ${says('lauf.json: befunde', 'findings')}`
      ].join('\n'),
      exitCode: 1
    })
  })
})

it('meldet Felder eines Befunds oder einer Frage, die wie auf der Kommandozeile heißen, auch in lauf.json', async () => {
  const findings = [{ id: 'K1', titel: 'Datenverlust', schwere: 'P0', severty: 'P0', files: ['a.ts'], branch: 'x' }]
  const questions = [{ text: 'Was?', 'haelt-auf': 'alles', blocks: '', next: 'x' }]
  const told = [
    'findings[0].titel: Dieses Feld gibt es nicht, sein Inhalt zählt nicht. Gemeint ist wohl „title“',
    'findings[0].schwere: Dieses Feld gibt es nicht, sein Inhalt zählt nicht. Gemeint ist wohl „severity“',
    'findings[0].severty: Dieses Feld gibt es nicht, sein Inhalt zählt nicht. Gemeint ist wohl „severity“',
    'questions[0].haelt-auf: Dieses Feld gibt es nicht, sein Inhalt zählt nicht. Gemeint ist wohl „blocks“'
  ]
  expect(read({ findings, questions }).warnings).toEqual(told.map((one) => `bau.json: ${one}`))
  const { call } = workshop({ title: 'K', summary: { updated }, findings, questions })
  const { out, exitCode } = await call(['pruefen'])
  expect([out.split('\n'), exitCode]).toEqual([told.map((one) => `lauf.json: ${one}`), 1])
})

describe('Datei eines Fachbereichs, die fast ganz kaputt ist', () => {
  const raw = (text: string) => readDepartment(ENTRY!, () => text)

  it('behält ohne lesbaren Zeitpunkt alles andere und meldet ihn', () => {
    const questions = [{ id: 'a', text: 'Wichtig?', blocks: 'alles' }]
    const why = {
      quatsch: 'erwartet Zeitpunkt wie 2026-01-05T10:30:00Z, da steht ein anderer Text',
      fehlt: 'fehlt, ist aber nötig'
    }
    for (const [when, says] of Object.entries(why))
      expect(raw(JSON.stringify({ ...(when !== 'fehlt' && { updated: when }), questions }))).toMatchObject({
        problem: undefined,
        questions,
        warnings: [`bau.json: updated: ${says}`]
      })
  })

  it('gibt bei sehr tiefer Schachtelung eine Meldung statt eines Absturzes', () => {
    expect(raw(`{"updated":"${updated}","x":${'['.repeat(20_000)}${']'.repeat(20_000)}}`)).toMatchObject({
      problem: 'Laufdatei auf origin/x ist nicht lesbar. bau.json: tiefer geschachtelt als 50 Ebenen'
    })
  })

  it('liest über das unsichtbare Zeichen von Windows am Anfang hinweg', () => {
    expect(raw(`\uFEFF{"updated":"${updated}"}`)).toMatchObject({ problem: undefined, updated })
  })

  it('nennt einen Namen, den Git nicht annimmt, statt die Datei als fehlend zu melden', () => {
    const named = (part: object) => readDepartment({ ...ENTRY!, ...part }, () => undefined).problem
    expect(named({ file: 'a\\bau.json' })).toContain('„a\\bau.json“ ist als Name in Git nicht erlaubt')
    expect(named({ file: '../x' })).toContain('nicht erlaubt')
    expect(named({ branch: '--all' })).toContain('nicht erlaubt')
    expect(named({})).toBe('keine Laufdatei auf origin/x')
  })
})

describe('Git', () => {
  it('nimmt keinen Namen, der eine Option wäre oder das Repository verlässt', () => {
    for (const ref of ['--output=x', '-x', 'a..b', 'a:b', 'a b', '', '@{u}']) expect(safeRef(ref), ref).toBe(false)
    for (const path of ['../x', 'a/../../x', '/etc/passwd', '-x', 'a\0b', '']) expect(safePath(path), path).toBe(false)
    expect(safeRef('origin/factory/kasse/bau') && safePath('.scratch/kasse/factory/bau.json')).toBe(true)
  })

  it('liest vom Branch, nicht aus dem Arbeitsordner, auch aus einem Unterordner', () => {
    const root = tempFolder()
    gitIn(root, 'init', '-q', '-b', 'main')
    mkdirSync(join(root, 'a'))
    writeFileSync(join(root, 'a/bau.json'), 'alt')
    gitIn(root, 'add', '.')
    gitIn(root, 'commit', '-q', '-m', 'x')
    writeFileSync(join(root, 'a/bau.json'), 'neu')
    const repository = repositoryAt(join(root, 'a'))
    expect(repository.read('main', 'a/bau.json')).toBe('alt')
    expect(repository.read('main', 'a/fehlt.json')).toBeUndefined()
    expect([repository.knows('main'), repository.knows('weg')]).toEqual([true, false])
    expect(repository.behind('main', 'weg')).toBeUndefined()
    expect(repository.behind('main', 'main')).toBe(0)
  }, 20_000)
})
