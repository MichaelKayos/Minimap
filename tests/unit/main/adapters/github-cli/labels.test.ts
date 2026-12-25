/** Das Label der Fastlane auf GitHub (workflows/87): die genauen Aufrufe, auch wenn schon jemand schneller war. */
import { describe, expect, it } from 'vitest'
import { createFastlaneWriter } from '@src/main/adapters/github-cli/labels'
import { createRequest } from '@src/main/adapters/github-cli/request'
import { GH_FAILURES } from '@tests/fakes/github-claims'

const looks = { color: 'D93F0B', description: 'Vorrang' }
const list = 'GET repos/org/demo/issues/12/labels?per_page=100'
const find = 'GET repos/org/demo/labels/fastlane'
const define = 'POST repos/org/demo/labels'
const add = 'POST repos/org/demo/issues/12/labels'
const remove = 'DELETE repos/org/demo/issues/12/labels/fastlane'
const named = (...names: string[]) => names.map((name) => ({ name, color: 'ffffff' }))
const cliError = (stderr: string) => Object.assign(new Error('gh'), { code: 1, stderr, stdout: '{}' })

/** Antwortet je Aufruf; ein `Error` scheitert, wie `gh` scheitert, und was fehlt, ist ein Fehler im Test. */
function github(answers: Record<string, unknown>) {
  const calls: string[] = []
  const fields: string[][] = []
  const run = async (args: string[]) => {
    const [, , , , method, path, ...rest] = args
    const call = method + ' ' + path
    calls.push(call)
    if (rest.length) fields.push(rest)
    if (!(call in answers)) throw new Error('Unerwartet: ' + call)
    const answer = answers[call]
    if (answer instanceof Error) throw answer
    return JSON.stringify(answer)
  }
  const write = createFastlaneWriter(createRequest(run))
  return { calls, fields, set: (on: boolean, seen = looks) => write('org/demo', 12, { on, looks: seen }) }
}

describe('Fastlane setzen', () => {
  it('fügt nur dieses Label hinzu, wenn das Repository es kennt', async () => {
    const { set, calls, fields } = github({ [list]: named('ui'), [find]: {}, [add]: named('ui', 'fastlane') })
    expect(await set(true)).toEqual({ value: true })
    expect(calls).toEqual([list, find, add])
    expect(fields).toEqual([['-f', 'labels[]=fastlane']])
  })

  it('legt das Label zuerst mit Farbe und Beschreibung an, wenn es fehlt', async () => {
    const { set, calls, fields } = github({
      [list]: [],
      [find]: GH_FAILURES.hidden,
      [define]: {},
      [add]: named('fastlane')
    })
    expect(await set(true)).toEqual({ value: true })
    expect(calls).toEqual([list, find, define, add])
    expect(fields[0]).toEqual(['-f', 'name=fastlane', '-f', 'color=D93F0B', '-f', 'description=Vorrang'])
  })

  it('macht weiter, wenn ein anderer das Label gerade angelegt hat', async () => {
    const { set } = github({
      [list]: [],
      [find]: GH_FAILURES.hidden,
      [define]: cliError('gh: Label already exists (HTTP 422)'),
      [add]: named('fastlane')
    })
    expect(await set(true)).toEqual({ value: true })
  })

  it('schreibt nichts, wenn es schon steht, auch groß geschrieben', async () => {
    const { set, calls } = github({ [list]: named('Fastlane') })
    expect(await set(true)).toEqual({ value: true })
    expect(calls).toEqual([list])
  })

  it('setzt nichts, wenn das Anlegen verweigert wird', async () => {
    const { set, calls } = github({ [list]: [], [find]: GH_FAILURES.hidden, [define]: GH_FAILURES.hidden })
    expect(await set(true)).toEqual({ reason: 'forbidden' })
    expect(calls).not.toContain(add)
  })

  it.each([
    ['eine Antwort ohne das Label', named('ui')],
    ['eine unlesbare Antwort', { message: 'ok' }]
  ])('gilt nicht als getan: %s', async (_name, answer) => {
    const { set } = github({ [list]: [], [find]: {}, [add]: answer })
    expect(await set(true)).toEqual({ reason: 'unavailable' })
  })
})

describe('Fastlane aufheben', () => {
  it('entfernt nur dieses Label', async () => {
    const { set, calls } = github({ [list]: named('ui', 'fastlane'), [remove]: named('ui') })
    expect(await set(false)).toEqual({ value: true })
    expect(calls).toEqual([list, remove])
  })

  it('ist getan, wenn es schon fehlt', async () => {
    const { set, calls } = github({ [list]: named('ui') })
    expect(await set(false)).toEqual({ value: true })
    expect(calls).toEqual([list])
  })

  it('ist getan, wenn es zwischen Lesen und Entfernen jemand anderes entfernt', async () => {
    const { set } = github({ [list]: named('fastlane'), [remove]: cliError('gh: Label does not exist (HTTP 404)') })
    expect(await set(false)).toEqual({ value: true })
  })
})

describe('Fastlane verweigert', () => {
  it.each(['offline', 'signed-out', 'rate-limit', 'forbidden', 'unavailable'] as const)(
    'nennt den Grund beim Lesen und beim Schreiben: %s',
    async (reason) => {
      expect(await github({ [list]: GH_FAILURES[reason] }).set(true)).toEqual({ reason })
      expect(await github({ [list]: [], [find]: {}, [add]: GH_FAILURES[reason] }).set(true)).toEqual({ reason })
      expect(await github({ [list]: named('fastlane'), [remove]: GH_FAILURES[reason] }).set(false)).toEqual({ reason })
    }
  )

  it('schreibt nicht auf unlesbare Labels', async () => {
    const { set, calls } = github({ [list]: { message: 'ok' } })
    expect(await set(true)).toEqual({ reason: 'unavailable' })
    expect(calls).toEqual([list])
  })
})
