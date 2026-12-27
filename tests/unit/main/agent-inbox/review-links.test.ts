import { jsonReviews } from '@src/main/adapters/app-data/review-profile'
import { it, expect, vi } from 'vitest'
import { memoryAppData } from '@tests/fakes/app-data'
import { uid } from '@tests/fakes/inbox-snapshot'
import { reviewLinks as linksOf } from '@src/main/agent-inbox/review-links'
import { createSerially } from '@src/main/workflow/board'
const serially = createSerially()
const reviewLinks = (data: Parameters<typeof linksOf>[0], environment: string) => linksOf(data, environment, serially)
const path = '.scratch/a/issues/01-test.md'
const question = { path, recipient: 'agent:tester', body: 'Bitte prüfen', requestId: uid(4) }
it('verknüpft erst beim ausdrücklichen Senden und nutzt nach Neustart dieselbe Inbox-ID', async () => {
  const { appData } = memoryAppData()
  const post = vi.fn(async () => ({ ok: true as const, id: uid(9) }))
  const links = () => reviewLinks(jsonReviews(appData), uid(1))
  expect(links().read(path)).toBeUndefined()
  expect(post).not.toHaveBeenCalled()
  expect(await links().send(question, uid(2), post)).toEqual({ ok: true, id: uid(9) })
  expect(post).toHaveBeenCalledWith(
    expect.objectContaining({ idempotencyKey: uid(2), body: question.body, to: [question.recipient] })
  )
  expect(links().read(path)?.chatId).toBe(uid(9))
  expect(reviewLinks(jsonReviews(appData), uid(3)).read(path)).toBeUndefined()
  expect(links().read('anderes Ticket')).toBeUndefined()
  await links().send({ ...question, requestId: uid(5) }, uid(2), post)
  expect(post).toHaveBeenLastCalledWith(expect.objectContaining({ threadId: uid(9), idempotencyKey: uid(5) }))
})
it('wiederholt nach Antwortverlust nur denselben Auftrag mit demselben Schlüssel', async () => {
  const { appData } = memoryAppData()
  const links = reviewLinks(jsonReviews(appData), uid(1))
  const post = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockResolvedValue({ ok: true, id: uid(8) })
  expect(await links.send(question, uid(2), post)).toHaveProperty('reason')
  expect(links.read(path)?.chatId).toBeUndefined()
  expect(await links.send({ ...question, body: 'Änderung' }, uid(2), post)).toHaveProperty('reason')
  expect(await links.send(question, uid(2), post)).toEqual({ ok: true, id: uid(8) })
  expect(post).toHaveBeenCalledTimes(2)
  expect(post.mock.calls[0]).toEqual(post.mock.calls[1])
})
it('hält eine Frage nach einem Dateigrund offen, bis sie gesendet oder verworfen ist', async () => {
  const { appData } = memoryAppData()
  const links = reviewLinks(jsonReviews(appData), uid(1))
  const post = vi
    .fn()
    .mockResolvedValueOnce({ reason: 'locked' })
    .mockResolvedValue({ ok: true, id: uid(8) })
  const other = { ...question, body: 'Andere Frage', requestId: uid(6) }
  expect(await links.send(question, uid(2), post)).toEqual({ reason: 'locked' })
  expect(await links.send(other, uid(2), post)).toEqual({ reason: 'changed' })
  expect(await links.discard(path, question.requestId)).toEqual({ ok: true })
  expect(await links.send(other, uid(2), post)).toEqual({ ok: true, id: uid(8) })
})
it('verwirft nur die genannte offene Frage, danach geht eine andere', async () => {
  const { appData } = memoryAppData()
  const links = reviewLinks(jsonReviews(appData), uid(1))
  const post = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockResolvedValue({ ok: true, id: uid(8) })
  await links.send(question, uid(2), post)
  expect(links.read(path)?.pending?.requestId).toBe(question.requestId)
  expect(await links.discard(path, uid(7))).toEqual({ reason: 'changed' })
  expect(await links.discard(path, question.requestId)).toEqual({ ok: true })
  expect(links.read(path)).toEqual({ threadId: uid(2) })
  expect(await links.discard(path, question.requestId)).toEqual({ reason: 'unavailable' })
  const other = { ...question, body: 'Andere Frage', requestId: uid(6) }
  expect(await links.send(other, uid(2), post)).toEqual({ ok: true, id: uid(8) })
})
it('sendet gleichzeitige Fragen nacheinander, die zweite sieht die erste', async () => {
  const { appData } = memoryAppData()
  let release!: () => void
  const post = vi.fn(
    () => new Promise<{ ok: true; id: string }>((done) => (release = () => done({ ok: true, id: uid(8) })))
  )
  const first = reviewLinks(jsonReviews(appData), uid(1)).send(question, uid(2), post)
  const second = reviewLinks(jsonReviews(appData), uid(1)).send(
    { ...question, body: 'Andere Frage', requestId: uid(6) },
    uid(2),
    post
  )
  await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(1))
  release()
  expect(await first).toEqual({ ok: true, id: uid(8) })
  await vi.waitFor(() => expect(post).toHaveBeenCalledTimes(2))
  release()
  expect(await second).toEqual({ ok: true, id: uid(8) })
  expect(post).toHaveBeenLastCalledWith(expect.objectContaining({ threadId: uid(8), idempotencyKey: uid(6) }))
})
it('lässt einen kaputten Eintrag aus, ohne ihn beim Senden zu ersetzen', async () => {
  const other = '.scratch/a/issues/02-test.md'
  const { appData, files } = memoryAppData({
    'review-chat-links.json': {
      [JSON.stringify([uid(1), path])]: { threadId: 'kaputt!' },
      [JSON.stringify([uid(1), other])]: { threadId: uid(3), chatId: uid(4) }
    }
  })
  const links = reviewLinks(jsonReviews(appData), uid(1))
  expect([...links.all()!.keys()]).toEqual([other])
  const post = vi.fn()
  expect(await links.send(question, uid(2), post)).toEqual({ reason: 'unavailable' })
  expect(post).not.toHaveBeenCalled()
  expect(files.get('review-chat-links.json')).toHaveProperty([JSON.stringify([uid(1), path])], { threadId: 'kaputt!' })
})
