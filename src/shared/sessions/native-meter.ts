import * as v from 'valibot'
import { identifier, sequence } from './native-values'
const amount = v.pipe(v.number(), v.minValue(0), v.maxValue(Number.MAX_VALUE))
export const modelSpend = v.object({ model: identifier, costUSD: amount })
const modelCall = v.object({ model: identifier, at: sequence, duration: sequence })
export const runMeter = v.object({
  calls: v.pipe(v.array(modelCall), v.maxLength(150)),
  models: v.pipe(v.array(modelSpend), v.maxLength(64))
})
export type RunMeter = v.InferOutput<typeof runMeter>
