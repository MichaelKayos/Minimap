/** Keine gemerkte Erlaubnis gilt für eine Datei mit Zugangsdaten: Danach fragt Minimap jedes Mal (remote-control/370). */
import { describe, expect, it } from 'vitest'
import { openRequests } from '@src/shared/sessions/native-session'
import { deferred } from '@tests/support/deferred'
import { approvalRun } from './approval-run'

const secret = (path: string) => /[/\\]\.env$/.test(path)
type Run = Awaited<ReturnType<typeof approvalRun>>
const file = ({ request }: Run, id: string, subject: string, more = {}) =>
  request(id, 'file', undefined, undefined, subject, more)
const open = ({ item }: Run) => (item.snapshot.phase === 'active' ? openRequests(item.snapshot) : [])

/** Die zwei Arten, mehr als eine Aktion zu erlauben. */
const wide: [string, (run: Run) => Promise<unknown>][] = [
  [
    '„Für diesen Chat erlauben“',
    (run) => run.item.answer({ ...file(run, 'vorher', 'a.ts'), decision: 'approve-session' })
  ],
  ['„Alles erlauben“', async (run) => run.item.allowAll(true)]
]

describe.each(wide)('nach %s', (_, allow) => {
  async function allowed(isCredential: Parameters<typeof approvalRun>[2] = secret) {
    const run = await approvalRun(undefined, true, isCredential)
    await allow(run)
    run.answer.mockClear()
    return run
  }

  it('geht eine gewöhnliche Datei ohne Rückfrage, `.env` fragt jedes Mal', async () => {
    const run = await allowed()
    const plain = file(run, 'a', 'src/a.ts')
    await run.settled()
    expect(run.answer).toHaveBeenCalledExactlyOnceWith({ ...plain, decision: 'approve' })
    for (const id of ['b', 'c']) {
      const asked = file(run, id, '.env')
      await run.settled()
      expect(open(run)).toMatchObject([{ requestId: id, subject: '.env' }])
      expect(await run.item.answer({ ...asked, decision: 'approve' })).toEqual({ value: true })
      expect(open(run)).toEqual([])
    }
    expect(run.answer).toHaveBeenCalledTimes(3)
  })

  it.each<[string, string, object]>([
    ['der volle Pfad', '/a/.env', {}],
    ['eine von mehreren Dateien', 'a.ts\n+ x\n.env\n+ y', { files: [{ path: 'a.ts' }, { path: '.env' }] }],
    ['der alte Name einer Umbenennung', '.env → b.ts', { files: [{ path: 'b.ts', previous: '.env' }] }],
    ['unklar, welche Dateien es sind', 'a.ts\n+ x\nb.ts\n+ y', {}]
  ])('fragt auch: %s', async (_case, subject, more) => {
    const run = await allowed()
    file(run, 'a', subject, more)
    await run.settled()
    expect(run.answer).not.toHaveBeenCalled()
    expect(open(run)).toHaveLength(1)
  })

  it('fragt, wenn das Nachsehen scheitert', async () => {
    const run = await allowed((path) => (path.endsWith('.ts') ? Promise.reject(Error('nicht lesbar')) : false))
    file(run, 'a', 'b.ts')
    await run.settled()
    expect(run.answer).not.toHaveBeenCalled()
    expect(open(run)).toHaveLength(1)
  })

  it('zählt ein Zurücknehmen während des Nachsehens', async () => {
    const looked = deferred<boolean>()
    const run = await allowed((path) => (path.endsWith('b.ts') ? looked.promise : false))
    file(run, 'a', 'b.ts')
    await run.settled()
    run.item.allowAll(false)
    looked.resolve(false)
    await run.settled()
    expect(run.answer).not.toHaveBeenCalled()
    expect(open(run)).toHaveLength(1)
  })
})

it('„Alles erlauben“ gibt eine offene Anfrage zu `.env` nicht frei, die übrigen schon', async () => {
  const run = await approvalRun(undefined, true, secret)
  file(run, 'a', '.env')
  const plain = file(run, 'b', 'b.ts')
  expect(run.item.allowAll(true)).toEqual({ value: true })
  await run.settled()
  expect(run.answer).toHaveBeenCalledExactlyOnceWith({ ...plain, decision: 'approve' })
  expect(open(run)).toMatchObject([{ requestId: 'a' }])
})

it('kann niemand antworten, lehnt Minimap sie ab, statt den Lauf warten zu lassen', async () => {
  const run = await approvalRun(undefined, true, secret)
  run.item.allowAll(true)
  run.item.unattend(() => true)
  const asked = file(run, 'a', '.env')
  await run.settled()
  expect(run.answer).toHaveBeenCalledExactlyOnceWith({ ...asked, decision: 'deny' })
})

it('eine schon beantwortete Anfrage taucht durch „Alles erlauben“ nicht wieder auf, solange das Werkzeug läuft', async () => {
  const run = await approvalRun(undefined, true, secret)
  run.answer.mockImplementation(async () => ({ value: true }))
  const asked = file(run, 'a', '.env')
  await run.item.answer({ ...asked, decision: 'approve' })
  expect(open(run)).toEqual([])
  run.item.allowAll(true)
  await run.settled()
  expect(open(run)).toEqual([])
  expect(run.answer).toHaveBeenCalledOnce()
})
