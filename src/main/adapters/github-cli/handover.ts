/**
 * Die Übergabe an den Autopiloten auf GitHub (remote-control/23): ein Label am Pull Request. Ob ein Rechner angefangen
 * hat, sagt sein Anspruch, eine Referenz, die es je Pull Request nur einmal geben kann. Wer zurücknimmt, entfernt erst
 * das Label und sieht dann nach dem Anspruch; wer beansprucht, macht es umgekehrt. So bemerkt es immer einer von beiden.
 * Nach einer Frage arbeitet der Autopilot erst weiter, wenn ihr Label weg ist (remote-control/25).
 */
import { HANDOVER_LABEL, handoverOf, QUESTION_LABEL, type Handover } from '../../../shared/pull-request-handover'
import type { HandoverOrder, HandoverReply } from '../../ports/pull-request-git'
import { claimOf } from './handed-claim'
import type { GitHubCall } from './command'
import { api, item, readPull, unreachable } from './pr-remote'

export async function handOver(gh: GitHubCall, repository: string, order: HandoverOrder): Promise<HandoverReply> {
  const { number, move, may } = order
  const labels = `repos/${repository}/issues/${number}/labels`
  const add = () => api(gh, labels, '-X', 'POST', '-f', `labels[]=${HANDOVER_LABEL}`)
  const remove = (name: string) => api(gh, `${labels}/${encodeURIComponent(name)}`, '-X', 'DELETE')
  const read = async () => {
    const row = await readPull(gh, repository, number)
    return row && { pr: item(repository, row), from: row.head.repo?.full_name.toLowerCase() }
  }
  // Ob es ankam, sagt GitHub selbst, nicht die Antwort auf den Auftrag.
  async function confirmed(reached: (now: Handover | undefined) => boolean): Promise<HandoverReply> {
    const after = await read()
    if (!after) return { reason: 'uncertain' }
    return reached(handoverOf(after.pr)) ? { value: after.pr } : { reason: 'rights' }
  }

  const [before, taken] = await Promise.all([read(), claimOf(gh, repository, number)])
  if (!before || taken === undefined)
    return { reason: (await unreachable(gh)) === 'signed-out' ? 'signed-out' : 'github' }
  const { pr, from } = before
  const now = handoverOf(pr)

  async function resume(): Promise<HandoverReply> {
    if (now !== 'question') return { value: pr }
    await remove(QUESTION_LABEL)
    return confirmed((state) => state !== 'question')
  }
  async function takeBack(): Promise<HandoverReply> {
    if (!now) return { value: pr }
    await remove(HANDOVER_LABEL)
    if (await claimOf(gh, repository, number)) {
      await add()
      return { reason: 'started' }
    }
    return confirmed((state) => !state)
  }
  async function give(): Promise<HandoverReply> {
    if (now) return { value: pr }
    if (from !== repository.toLowerCase()) return { reason: 'fork' }
    if (!may(pr)) return { reason: 'open' }
    await add()
    return confirmed((state) => !!state)
  }

  if (move === 'check') return { value: pr }
  if (move === 'resume') return resume()
  if (taken || (now && now !== 'queued')) return { reason: 'started' }
  return move === 'take-back' ? takeBack() : give()
}
