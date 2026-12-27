import type { AbsolutePath } from '../../shared/brands'
import type { InboxGrant } from '../../shared/agent-inbox/access'
import type { InboxAccess } from './access'
import type { InboxClaims } from './claims'
import type { InboxCoordinator } from './coordinator'
import type { DeliveryRecord } from './delivery-journal'
import type { InboxAnswer } from './delivery-turn'
import type { EnvironmentFiles } from '../ports/environment-files'
import { createInboxScanner, type InboxScan } from './scan'

type Parts = {
  coordinator: InboxCoordinator
  claims: InboxClaims
  access: Pick<InboxAccess, 'review'>
  files: EnvironmentFiles
}
type Letter = InboxScan['threads'][number]['messages'][number]

function answeredQuestion(history: Letter[], answer: InboxAnswer) {
  const decision = answer.message
  const question = history.find((m) => m.id === decision.replyTo)
  if (!question || !question.replyTo || question.from !== 'agent:' + answer.profile.id) return
  if (question.kind !== 'question' && question.kind !== 'decision_request') return
  if (!question.to.includes('human:owner') || question.correlationId !== decision.correlationId) return
  const order = history.find((m) => m.id === question.replyTo)
  if (!order || order.correlationId !== decision.correlationId || !order.to.includes(question.from)) return
  if (!['assignment', 'handoff'].includes(order.kind) || !order.from.startsWith('agent:')) return
  if (!answer.profile.allowedTargets.includes(order.from)) return
  return { question, order }
}

function canReceive(grant: InboxGrant, recipient: string) {
  return grant.state === 'approved' && grant.requested.actor === recipient && grant.requested.rights.includes('read')
}

async function verifiedOrder(context: AbsolutePath, parts: Parts, order: Letter, question: Letter) {
  const log = await parts.claims.list(context, question.from)
  if ('reason' in log) return
  const claim = log.value.find(
    (c) => c.resultId === question.id && !c.bundle && c.state === 'completed' && c.via === 'automatic'
  )
  if (
    !claim ||
    claim.messageId !== order.id ||
    claim.threadId !== order.threadId ||
    claim.fingerprint !== order.fingerprint
  )
    return
  const pending = await parts.coordinator.scan(context)
  if ('reason' in pending) return
  if (pending.value.some((p) => p.id === order.id && p.origin === 'verified' && p.fingerprint === order.fingerprint))
    return claim
}

/** Die menschliche Entscheidung beantwortet die Rückfrage. Nur ein belegter
 * Auftrag erlaubt die passive Ergebnisrückgabe an dessen ursprünglichen Absender. */
export async function returnRoute(context: AbsolutePath, row: DeliveryRecord, answer: InboxAnswer, parts: Parts) {
  const { message, decision } = answer
  if (
    row.managed?.origin !== 'verified' ||
    decision.kind !== 'reply' ||
    message.from !== 'human:owner' ||
    message.questionAction !== 'answer'
  )
    return
  const { coordinator, files, access } = parts
  const root = await coordinator.resolve(context)
  if ('reason' in root || root.value.id !== row.managed.inboxId || root.value.checkout !== row.managed.checkout) return
  const scan = await createInboxScanner(files, root.value.root)()
  if (!scan.complete) return
  const history = scan.threads.find((t) => t.id === row.threadId)?.messages
  const chain = history && answeredQuestion(history, answer)
  if (!chain) return
  const { order, question } = chain
  const claim = await verifiedOrder(context, parts, order, question)
  if (!claim) return
  const current = async () => {
    const policy = await access.review(context, () => true)
    if ('reason' in policy || !policy.value.grants.some((grant) => canReceive(grant, order.from))) return false
    if (!(await coordinator.claimProof.source(root.value, claim))) return false
    return (await coordinator.claimProof.result(root.value, claim)) === question.id
  }
  return { recipient: order.from, current }
}
