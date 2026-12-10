import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { workflow } from '../../../../src/shared/contract/workflow'

describe('Vertrag Workflow: eingeklappte Abschnitte des Feature Backlogs (workflow-board/49)', () => {
  it('gibt weitere Felder nicht an den Handler weiter (docs/adr/0014, kein v.strictObject)', () => {
    expect(workflow.setBacklogCollapsed.kind).toBe('message')
    expect(
      v.parse(workflow.setBacklogCollapsed.input, { environment: 'C:/a', sections: ['epics'], window: 1 })
    ).toStrictEqual({ environment: 'C:/a', sections: ['epics'] })
  })
})
