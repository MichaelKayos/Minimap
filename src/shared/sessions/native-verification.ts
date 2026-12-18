import * as v from 'valibot'
import { identifier, nativeSessionId, sequence, options } from './native-values'
export const verificationRequest = v.strictObject({
  sessionId: nativeSessionId,
  sequence,
  grantId: identifier,
  goal: v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(2000)),
  model: options.entries.model,
  effort: options.entries.effort
})
export type VerificationRequest = v.InferOutput<typeof verificationRequest>
export const verificationOutcome = v.picklist(['done', 'budget'])
