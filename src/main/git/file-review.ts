import type { GitReview } from '../ports/git'
import type { FileReviewStore } from '../ports/review-profile'

/** Die akzeptierten Fassungen; `undefined`, wenn sie nicht lesbar sind. */
function acceptedFiles(read: ReturnType<FileReviewStore['read']>) {
  if (read && 'reason' in read) return undefined
  return read?.accepted ?? []
}

/** Die angenommenen Fassungen als Teil `review.accepted` des Ports `Git` (architecture/134). */
export function acceptedReview(reviews: Pick<FileReviewStore, 'read'>): Pick<GitReview, 'accepted'> {
  return {
    async accepted(root, scope) {
      const accepted = acceptedFiles(reviews.read(root, scope))
      return accepted ? { value: accepted } : { reason: 'unavailable' }
    }
  }
}
