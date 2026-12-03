/** Ein Fehler, dessen Art feststeht. `failureOf` macht daraus ein Ergebnis. */
import { unexpected, type Failure, type FailureKind } from '../shared/failure'

export class Failed extends Error {
  readonly failure: Failure

  constructor(kindOrFailure: FailureKind | Failure, message?: string) {
    const failure = typeof kindOrFailure === 'string'
      ? { kind: kindOrFailure, message: message ?? '' }
      : kindOrFailure
    super(failure.message)
    this.failure = failure
  }
}

export function failureOf(error: unknown): Failure {
  return error instanceof Failed ? error.failure : unexpected(error)
}
