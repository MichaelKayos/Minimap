import { expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import RunPendingActions from '@src/renderer/src/components/workflows/monitor/RunPendingActions.vue'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'
import type { GitQuestion } from '@src/shared/workflows/git'
import { vi } from 'vitest'

it('zeigt Ziel, Stand und Folgen und entfernt beim Ablehnen keinen Worktree', async () => {
  const q: GitQuestion = {
    kind: 'workflow-git',
    nodeId: 'cleanup',
    operation: 'cleanup',
    target: 'cleanup:worktree',
    folder: '/projekt/baum',
    branch: 'demo',
    head: 'aa',
    tip: 'aa',
    active: null,
    conflicts: 0,
    changes: 0,
    stamp: 'index',
    blocked: false
  }
  const questionId = JSON.stringify(q)
  const { wrapper } = mountWithApp(RunPendingActions, {
    props: {
      source: { runId: 'run', sequence: 1 },
      ended: false,
      pending: {
        nodeId: 'cleanup',
        runId: 'run',
        tokenId: 1,
        invocationId: 2,
        revision: 0,
        status: 'waiting',
        questionId
      }
    }
  })
  const change = vi.spyOn(useWorkflowRunsStore(), 'change').mockResolvedValue(undefined)
  expect(wrapper.text()).toContain('/projekt/baum')
  expect(wrapper.text()).toContain('demo')
  expect(wrapper.text()).toContain('Branch bleibt')
  expect(change).not.toHaveBeenCalled()
  await wrapper.get('button').trigger('click')
  expect(change).toHaveBeenCalledWith({
    runId: 'run',
    sequence: 1,
    invocationId: 2,
    kind: 'answer',
    questionId,
    answer: 'reject'
  })
  wrapper.unmount()
})
