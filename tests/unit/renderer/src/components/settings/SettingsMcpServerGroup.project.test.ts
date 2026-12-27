/**
 * Einstellungen › MCP-Server › *Im Projekt* mit dem Store (mcp-server/08): liest den Stand beim Erscheinen, schreibt
 * nur nach der Bestätigung im Diff und zeigt danach den neuen Stand. Ohne Klick geht kein `mcpProject.apply` hinaus.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { absolutePath } from '@src/shared/brands'
import { contract } from '@src/shared/contract'
import type { ProjectEntryState, ProjectSetupStatus } from '@src/shared/mcp/project-setup'
import { lineDiff } from '@src/shared/util/line-diff'
import SettingsMcpServerGroup from '@src/renderer/src/components/settings/SettingsMcpServerGroup.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useNoticesStore } from '@src/renderer/src/stores/notices'

const status = (state: ProjectEntryState): ProjectSetupStatus => ({
  files: [
    {
      file: '.mcp.json',
      state: 'ready',
      exists: state !== 'missing',
      version: state === 'missing' ? 'v0' : 'v1',
      entries: { extensions: state, inbox: state },
      setUp: state === 'configured' ? null : lineDiff('', '{}\n'),
      remove: state === 'missing' ? null : lineDiff('{}\n', '')
    }
  ]
})

async function group(result: { ok: true } | { reason: 'write-failed' } = { ok: true }) {
  let current = status('missing')
  const api = createFakeApi()
  api.answer(contract.mcpProject.status, () => current)
  api.answer(contract.mcpProject.apply, ({ action }) => {
    if ('ok' in result) current = status(action === 'set-up' ? 'configured' : 'missing')
    return result
  })
  const pinia = createPinia()
  setActivePinia(pinia)
  useEnvironmentStore().environment = { name: 'nordlicht', path: absolutePath('/code/nordlicht') }
  const mounted = mountWithApp(SettingsMcpServerGroup, { api, pinia, attach: true })
  await flushPromises()
  return mounted
}

const project = (wrapper: Awaited<ReturnType<typeof group>>['wrapper']) => wrapper.get('[data-section="project"]')

describe('Einstellungen › MCP-Server › Im Projekt (mcp-server/08)', () => {
  it('liest beim Erscheinen; Abbrechen im Diff schreibt nichts', async () => {
    const { wrapper, api } = await group()
    expect(api.mcpProject.status).toHaveBeenCalledTimes(1)
    expect(project(wrapper).get('[data-entry-state]').text()).toContain('nicht eingerichtet')
    await project(wrapper).get('.file-head button').trigger('click')
    await wrapper.get('.mcp-diff-dialog .actions .button.quiet').trigger('click')
    await flushPromises()
    expect(api.mcpProject.apply).not.toHaveBeenCalled()
  })

  it('Einrichten nach Bestätigung, dann eingerichtet; Entfernen nach Bestätigung, dann nicht eingerichtet', async () => {
    const { wrapper, api } = await group()
    await project(wrapper).get('.file-head button').trigger('click')
    await wrapper.get('.mcp-diff-dialog .button.primary').trigger('click')
    await flushPromises()
    expect(api.mcpProject.apply).toHaveBeenCalledWith({
      file: '.mcp.json',
      action: 'set-up',
      version: 'v0',
      replace: false
    })
    expect(project(wrapper).get('[data-entry-state]').text()).toContain('eingerichtet')
    expect(project(wrapper).get('[data-entry-state]').attributes('data-entry-state')).toBe('configured')
    await project(wrapper).get('.file-head button').trigger('click')
    await wrapper.get('.mcp-diff-dialog .button.danger').trigger('click')
    await flushPromises()
    expect(project(wrapper).get('[data-entry-state]').attributes('data-entry-state')).toBe('missing')
  })

  it('scheitert das Schreiben, kommt ein ruhiger Hinweis, und der Stand bleibt', async () => {
    const { wrapper } = await group({ reason: 'write-failed' })
    await project(wrapper).get('.file-head button').trigger('click')
    await wrapper.get('.mcp-diff-dialog .button.primary').trigger('click')
    await flushPromises()
    expect(useNoticesStore().notice?.text).toBe('„.mcp.json“ nicht geschrieben: Die Datei ließ sich nicht schreiben.')
    expect(project(wrapper).get('[data-entry-state]').attributes('data-entry-state')).toBe('missing')
  })
})
