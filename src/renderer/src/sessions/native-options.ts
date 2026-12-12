import type { NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { NativeDraft } from '../../../shared/contract/native'

export function selectModel(model: NativeCapabilities['models'][number], previous: string | null) {
  const effort = previous && model.efforts.includes(previous) ? previous : model.defaultEffort
  return { model: model.id, effort, adjusted: previous !== null && previous !== effort }
}

export function canApprove({ profiles, features }: NativeCapabilities) {
  return (
    profiles.includes('approval') &&
    features.sandbox === 'confirmed' &&
    features['file-approval'] === 'confirmed' &&
    features['command-approval'] === 'confirmed'
  )
}

export function nextOptions(data: NativeCapabilities, previous?: NativeDraft['options']) {
  const model = data.models.find((item) => item.id === previous?.model) ?? data.models[0]
  if (!model || !data.profiles.includes('read-only')) return
  const { effort } = selectModel(model, previous?.effort ?? null)
  const profile = previous?.profile === 'approval' && canApprove(data) ? 'approval' : 'read-only'
  return { model: model.id, effort, profile } satisfies NativeDraft['options']
}

export function referenceLabel(reference: NativeDraft['references'][number]): string {
  switch (reference.kind) {
    case 'attachment':
      return reference.name
    case 'skill':
      return reference.id
    case 'file':
      return reference.entry
    case 'lines':
      return reference.entry + ':' + reference.from + '–' + reference.to
    case 'review-line':
      return reference.entry + ':' + reference.line
    case 'quote':
      return reference.text
  }
}
