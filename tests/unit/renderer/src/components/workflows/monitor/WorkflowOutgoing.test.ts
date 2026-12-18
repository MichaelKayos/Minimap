import { it, expect, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import RunPendingActions from '@src/renderer/src/components/workflows/monitor/RunPendingActions.vue'
import { useWorkflowRunsStore } from '@src/renderer/src/stores/workflow-runs'

it('zeigt Ziel und Nutzdaten, lässt das Geheimnis weg und bestätigt nichts von selbst', async () => {
  const target = 'https://api.github.com/repos/example/app/pulls'
  const action = { kind: 'http', mode: 'pull', head: 'review', base: 'main', title: 'Review', body: 'Änderung', target }
  const node = {
    id: 'publish',
    kind: 'service' as const,
    x: 0,
    y: 0,
    width: 40,
    height: 40,
    settings: { action, secretRefs: ['githubKey'] }
  }
  const pending = {
    runId: 'local',
    revision: 1,
    invocationId: 2,
    nodeId: node.id,
    tokenId: 1,
    status: 'waiting' as const,
    questionId: 'confirm-external:123'
  }
  const { wrapper } = mountWithApp(RunPendingActions, {
    props: { source: { runId: 'local', sequence: 1 }, node, pending, ended: false }
  })
  const change = vi.spyOn(useWorkflowRunsStore(), 'change').mockResolvedValue(undefined)
  expect(wrapper.text()).toContain(target)
  expect(wrapper.get('pre').text()).toContain('Änderung')
  expect(wrapper.text()).not.toContain('githubKey')
  expect(wrapper.text()).toContain('Daten jetzt senden')
  expect(change).not.toHaveBeenCalled()
  await wrapper.get('button').trigger('click')
  expect(change).toHaveBeenCalledWith(
    expect.objectContaining({ kind: 'answer', questionId: pending.questionId, answer: 'reject' })
  )
  wrapper.unmount()
})
