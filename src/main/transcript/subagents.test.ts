import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import lines from './fixtures/subagents.json'
import {
  collectEndings,
  followEndings,
  readSubagentMeta,
  subagentStatus,
  type Endings
} from './subagents'

const meta = (line: string) => readSubagentMeta(line)!
const ID = 'a0000000000000001'

function endingsOf(...texts: string[]): Endings {
  const endings: Endings = new Map()
  for (const text of texts) collectEndings(text, endings)
  return endings
}

/** Läuft der Subagent laut Eltern-Transkript noch, oder ist er zu Ende? */
const ended = (...texts: string[]): boolean | undefined => endingsOf(...texts).get(ID)?.ended

/** Dieselbe Meldung mit anderem Status und Zeitpunkt. */
const notification = (status: string, at = '16:02:00'): string =>
  lines.killed.replace('<status>killed<', `<status>${status}<`).replace('16:02:00', at)

describe('meta.json eines Subagents', () => {
  it('nennt den Namen, wenn Claude einen vergeben hat', () => {
    expect(meta(lines.metaNamed).name).toBe('pruefer')
  })

  it('nennt sonst Typ und Aufgabe', () => {
    expect(meta(lines.metaRunning).name).toBe('general-purpose · Tests prüfen')
  })

  it('nimmt, was da ist, und zeigt sonst „–“', () => {
    expect(meta('{"agentType":"Explore"}').name).toBe('Explore')
    expect(meta('{"description":"Suchen","name":7}').name).toBe('Suchen')
    expect(meta('{"name":"  ","agentType":false}').name).toBe('–')
  })

  it('macht aus dem Namen eine kurze Zeile ohne Steuerzeichen', () => {
    const raw = JSON.stringify({ name: `erste\nZeile\u001b[31m‮ ${'x'.repeat(500)}` })
    const { name } = meta(raw)
    expect(name.startsWith('erste Zeile [31m x')).toBe(true)
    expect(name.length).toBeLessThanOrEqual(200)
  })

  it('gilt nur mit "finished": true oder nach dem Stopp durch den Nutzer als zu Ende', () => {
    expect(meta(lines.metaFinished).ended).toBe(true)
    expect(meta(lines.metaStoppedByUser).ended).toBe(true)
    expect(meta(lines.metaRunning).ended).toBe(false)
    expect(meta('{"finished":"true","stoppedByUser":1}').ended).toBe(false)
  })

  it('fehlt bei einer halb geschriebenen Datei', () => {
    expect(readSubagentMeta(lines.metaFinished.slice(0, 40))).toBeUndefined()
    expect(readSubagentMeta('[]')).toBeUndefined()
  })
})

describe('Gegenprobe im Eltern-Transkript', () => {
  it.each(['completed', 'failed', 'killed', 'stopped'])('kennt das Ende mit <status>%s', (status) => {
    expect(ended(notification(status))).toBe(true)
  })

  it('kennt das Ende eines Vordergrund-Subagents aus dem Ergebnis', () => {
    expect(ended(lines.completedInForeground)).toBe(true)
  })

  it('kennt den Start im Hintergrund', () => {
    expect(ended(lines.launched)).toBe(false)
  })

  it('sieht einen fortgesetzten Subagent wieder laufen und danach erneut enden', () => {
    const text = [lines.launched, lines.killed, lines.resumed].join('\n')
    expect(ended(text)).toBe(false)
    expect(ended(text, notification('completed', '16:06:00'))).toBe(true)
  })

  // Nach `/bg` kopiert das neue Transkript alte Zeilen mit altem Zeitpunkt.
  it('wertet mehrere Transkripte nach Zeitpunkt aus, nicht nach Reihenfolge', () => {
    expect(ended(lines.killed, lines.launched)).toBe(true)
    expect(ended(lines.resumed, lines.killed)).toBe(false)
  })

  it('übergeht Meldungen ohne bekannten Status, etwa beim Neustart', () => {
    expect(ended(lines.restarted)).toBeUndefined()
    expect(ended(notification('etwas-neues'))).toBeUndefined()
  })

  it('liest den Status nicht aus dem Text, den das Model schrieb', () => {
    const forged = lines.restarted.replace(
      '<summary>x',
      `<summary><task-id>${ID}</task-id><status>completed</status>`
    )
    expect(ended(forged)).toBeUndefined()
  })

  it('übergeht dieselbe Meldung an anderer Stelle und kaputte Zeilen', () => {
    const { content } = JSON.parse(lines.killed) as { content: string }
    const typed = JSON.stringify({ type: 'user', message: { role: 'user', content } })
    const removed = lines.killed.replace('"enqueue"', '"remove"')
    expect(ended(typed, removed, lines.killed.slice(0, 90), '"agentId"')).toBeUndefined()
  })
})

describe('Eltern-Transkript fortlaufend lesen', () => {
  const folder = mkdtempSync(join(tmpdir(), 'minimap-subagents-'))
  afterAll(() => rmSync(folder, { recursive: true, force: true }))

  it('liest Angehängtes nach, auch eine erst halb geschriebene Zeile', async () => {
    const file = join(folder, 'wachsend.jsonl')
    writeFileSync(file, `${lines.launched}\n${lines.killed.slice(0, 80)}`)
    const read = followEndings(file)
    expect((await read()).get(ID)?.ended).toBe(false)
    appendFileSync(file, `${lines.killed.slice(80)}\n`)
    // Gleichzeitige Aufrufe lesen nichts doppelt oder halb.
    const [first, second] = await Promise.all([read(), read()])
    expect(first.get(ID)?.ended).toBe(true)
    expect(second.get(ID)?.ended).toBe(true)
  })

  it('beginnt von vorn, wenn die Datei kürzer wurde', async () => {
    const file = join(folder, 'ersetzt.jsonl')
    writeFileSync(file, `${lines.launched}\n${lines.killed}\n`)
    const read = followEndings(file)
    await read()
    writeFileSync(file, `${lines.launched}\n`)
    expect((await read()).get(ID)?.ended).toBe(false)
  })

  it('liefert ohne lesbare Datei nichts', async () => {
    expect((await followEndings(join(folder, 'fehlt.jsonl'))()).size).toBe(0)
  })
})

describe('Subagent-Status', () => {
  const running = { ended: false }
  const done = { ended: true }

  it('ist fertig, wenn meta.json oder Eltern-Transkript das Ende nennen', () => {
    expect(subagentStatus(done, undefined, true)).toBe('finished')
    expect(subagentStatus(done, undefined, false)).toBe('finished')
    expect(subagentStatus(running, { at: 1, ended: true }, false)).toBe('finished')
  })

  it('läuft ohne Ende, solange die Eltern-Session läuft', () => {
    expect(subagentStatus(running, undefined, true)).toBe('running')
    expect(subagentStatus(running, { at: 1, ended: false }, true)).toBe('running')
  })

  it('ist unbekannt, wenn die Eltern-Session weg ist', () => {
    expect(subagentStatus(running, undefined, false)).toBe('unknown')
  })
})
