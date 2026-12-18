// `npm run typecheck` (infrastructure/24): die vier Typprüfungen nebeneinander, siehe scripts/lib/parallel-steps.mjs.
import { resolve } from 'node:path'
import { runStepsInTerminal, typecheckSteps } from '../lib/parallel-steps.mjs'

const root = resolve(import.meta.dirname, '..', '..')
process.exit(await runStepsInTerminal(typecheckSteps(process.execPath, root), root))
