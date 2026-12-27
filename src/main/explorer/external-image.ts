import type { OutputOf } from '../../shared/contract/define'
import type { preview } from '../../shared/contract/preview'
import { imageAddress } from '../../shared/external-image'
import { PREVIEW_IMAGE_BYTES } from '../../shared/explorer'
import { sniffImageType } from '../../shared/workflow/images'
import type { ImageNetwork } from '../ports/image-network'

type Rules = () => Record<string, 'allow' | 'block'>

function permission(host: string, once: string | undefined, rules: Rules) {
  const setting = rules()[host]
  if (setting === 'block') return 'blocked'
  return setting === 'allow' || host === once ? 'allow' : 'approval'
}

function checked(
  result: Exclude<Awaited<ReturnType<ImageNetwork>>, { redirect: string }>
): OutputOf<typeof preview.externalImage> {
  if ('reason' in result) return result
  if (result.data.byteLength > PREVIEW_IMAGE_BYTES) return { reason: 'too-large' }
  if (sniffImageType(result.data) !== result.mimeType) return { reason: 'type' }
  return result
}

/** Nur der freigegebene Host erhält die Anfrage. Fremde Ziele brauchen ihre eigene Freigabe. */
export async function loadExternalImage(
  network: ImageNetwork,
  input: { address: string; once: boolean },
  rules: Rules
): Promise<OutputOf<typeof preview.externalImage>> {
  const initial = imageAddress(input.address)
  if (!initial) return { reason: 'blocked' }
  const once = input.once ? initial.hostname : undefined
  let target = initial
  for (let step = 0; step < 5; step++) {
    const access = permission(target.hostname, once, rules)
    if (access !== 'allow') return step === 0 ? { reason: access } : { redirect: target.href }
    const result = await network(target.href, PREVIEW_IMAGE_BYTES)
    if (permission(target.hostname, once, rules) !== 'allow') return { reason: 'blocked' }
    if (!('redirect' in result)) return checked(result)
    const next = imageAddress(result.redirect, target)
    if (!next) return { reason: 'blocked' }
    target = next
  }
  return { reason: 'failed' }
}
