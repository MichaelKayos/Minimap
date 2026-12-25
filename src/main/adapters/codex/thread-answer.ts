/** Was Codex zu einem geöffneten Thread zurückmelden muss (Q43): Chat und Agenten-Turn prüfen dieselben Felder. */
import * as v from 'valibot'
import { codexThreadAnswer, type CodexThreadPolicy } from '../../../shared/cli-calls/codex'

export function policyAnswer(policy: CodexThreadPolicy) {
  const { approvalPolicy, sandbox } = codexThreadAnswer(policy)
  return {
    approvalPolicy: v.literal(approvalPolicy),
    sandbox: v.object({ type: v.literal(sandbox.type), networkAccess: v.literal(sandbox.networkAccess) })
  }
}
