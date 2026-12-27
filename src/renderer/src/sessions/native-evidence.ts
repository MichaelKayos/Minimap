import { MAX_PROMPT } from '../../../shared/contract/values'
import type { Draft } from './native-queue'
import type { MarkedElement } from '../../../shared/browser-marking'
import { addReference } from './native-references'

export function selectedDetails(targets: readonly MarkedElement[]) {
  return targets.map(({ anchor: { tag, role, name, testId, htmlId, classes, box, styles } }) => ({
    tag,
    role,
    name,
    testId,
    htmlId,
    classes,
    box,
    styles
  }))
}

export function addEvidence(draft: Draft, text: string, image?: Uint8Array) {
  const next = [draft.text, text].filter(Boolean).join('\n\n')
  if (next.length > MAX_PROMPT) return false
  if (image) {
    const name = 'preview-' + Date.now() + '.png'
    if (draft.attachments.length >= 8 || !addReference(draft.references, { kind: 'attachment', name })) return false
    draft.attachments.push(new File([image.slice()], name, { type: 'image/png' }))
  }
  draft.text = next
  return true
}
