// `npm run typecheck` (infrastructure/24): die vier Typprüfungen nebeneinander, siehe scripts/lib/parallel-steps.mjs; auf einem
// kleinen Rechner nacheinander und ohne vue-tsc (testarchitektur/101).
import { resolve } from 'node:path'
import { isSmallMachine } from '../lib/machine-queue.mjs'
import { SKIPPED_WHEN_SMALL, oneLane, runLanesInTerminal, typecheckSteps } from '../lib/parallel-steps.mjs'

const root = resolve(import.meta.dirname, '..', '..')
const small = isSmallMachine()
const lanes = typecheckSteps(process.execPath, root, { small }).map((step) => [[step]])
process.exit(await runLanesInTerminal(small ? oneLane(lanes) : lanes, root, small ? SKIPPED_WHEN_SMALL : []))
