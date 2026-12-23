import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import ImportView from '@src/renderer/src/components/outside-import/ImportView.vue'
import { defaultImportOptions, type ImportItem, type ImportState } from '@src/shared/outside-import'
it('wendet ein Profil ohne Quellfreigabe an und speichert das geänderte Ziel', async () => {
  const options = { ...defaultImportOptions(), target: 'material' }
  const profile = { id: 'a', name: 'Test', global: true, options }
  const saveProfile = vi.fn().mockResolvedValue({ value: true })
  const { wrapper } = mountWithApp(ImportView, {
    api: {
      outsideImport: {
        state: async () => ({ value: { budget: 2000000000, profiles: [profile], runs: [] } }),
        saveProfile
      }
    }
  })
  await flushPromises()
  await wrapper.get('[data-import="profile"]').setValue('a')
  expect(wrapper.get('[data-import="preview"]').attributes('disabled')).toBeDefined()
  await wrapper.get('[data-import="target"]').setValue('fotos')
  await wrapper.get('[data-import="save"]').trigger('click')
  expect(saveProfile).toHaveBeenCalledWith({ ...profile, options: { ...options, target: 'fotos' } })
  wrapper.unmount()
})
it('zeigt nur sichtbare Zeilen, schützt sensible Dateien und verlangt die Bestätigung lokaler Änderungen', async () => {
  const item: ImportItem = {
    source: '/a',
    target: 'a',
    sourceStamp: '1',
    targetStamp: '2',
    directory: false,
    status: 'pending',
    size: 1,
    sensitive: false,
    conflict: 'local',
    git: 'tracked'
  }
  const items = [
    item,
    { ...item, target: '.env', sensitive: true, conflict: 'none' as const },
    ...Array.from({ length: 2048 }, (_, index) => ({ ...item, target: 'datei' + index, conflict: 'none' as const }))
  ]
  const state: ImportState = { budget: 100000, profiles: [], runs: [] }
  const start = vi.fn().mockImplementation(async () => {
    state.runs.push({
      id: 'run',
      options: defaultImportOptions(),
      sources: ['/a'],
      started: 1,
      status: 'complete',
      items: [{ ...item, status: 'copied' }]
    })
    return { value: 'run' }
  })
  const { wrapper } = mountWithApp(ImportView, {
    api: {
      outsideImport: {
        state: async () => ({ value: state }),
        select: async () => ({ value: { token: 'token', sources: ['/a'] } }),
        scan: async () => ({ value: 'scan' }),
        page: async () => ({ value: { items, done: true, partial: false } }),
        start
      }
    }
  })
  const action = async (name: string) => {
    await wrapper.get('[data-import="' + name + '"]').trigger('click')
    await flushPromises()
  }
  await action('files')
  await action('preview')
  expect(wrapper.findAll('[data-target]').length).toBeLessThan(20)
  await wrapper.get('[data-target="a"] select').setValue('overwrite')
  expect(wrapper.get('[data-import="start"]').attributes('disabled')).toBeDefined()
  await wrapper.get('[data-confirm]').setValue(true)
  await action('start')
  expect(start).toHaveBeenCalledOnce()
  expect(start.mock.calls[0]?.[0].decisions).toHaveLength(2049)
  await action('history')
  expect(wrapper.find('[data-run-status="complete"]').exists()).toBe(true)
  wrapper.unmount()
})
it('sperrt die Ordnerauswahl bis zur letzten Seite und liest nach einem Zielwechsel neu ein', async () => {
  const folder: ImportItem = {
    source: '/a',
    target: 'a',
    sourceStamp: '1',
    targetStamp: '',
    directory: true,
    status: 'pending',
    size: 0,
    sensitive: false,
    conflict: 'none',
    git: 'new'
  }
  const scan = vi.fn().mockResolvedValue({ value: 'scan' })
  let finish = () => {}
  const wait = new Promise<void>((resolve) => {
    finish = resolve
  })
  const { wrapper } = mountWithApp(ImportView, {
    api: {
      outsideImport: {
        state: async () => ({ value: { budget: 100000, profiles: [], runs: [] } }),
        select: async () => ({ value: { token: 'token', sources: ['/a'] } }),
        scan,
        control: async () => ({ value: true }),
        page: async ({ offset }) => {
          if (offset) await wait
          return { value: { items: offset ? [] : [folder], done: !!offset, partial: false } }
        }
      }
    }
  })
  await wrapper.get('[data-import="folders"]').trigger('click')
  await flushPromises()
  await wrapper.get('[data-import="preview"]').trigger('click')
  await flushPromises()
  expect(wrapper.get('[data-target="a"] input').attributes('disabled')).toBeDefined()
  finish()
  await vi.waitFor(() => expect(wrapper.get('[data-target="a"] input').attributes('disabled')).toBeUndefined())
  vi.useFakeTimers()
  try {
    await wrapper.get('[data-import="target"]').setValue('fotos')
    expect(wrapper.find('[data-import="start"]').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(400)
    expect(scan).toHaveBeenCalledTimes(2)
  } finally {
    vi.useRealTimers()
  }
  await vi.waitFor(() => expect(wrapper.get('[data-target="a"] input').attributes('disabled')).toBeUndefined())
  wrapper.unmount()
})

it('fordert für externe Dateilisten eine Freigabe an und lässt Text im Eingabefeld', async () => {
  const select = vi.fn().mockResolvedValue({ reason: 'cancelled' })
  const { wrapper } = mountWithApp(ImportView, {
    api: {
      pathOfFile: (file: File) => '/extern/' + file.name,
      outsideImport: { state: async () => ({ value: { budget: 100000, profiles: [], runs: [] } }), select }
    }
  })
  const files = [new File(['Text'], 'Entwurf.md')]
  const send = async (type: 'paste' | 'drop', entries: File[]) => {
    const event = new Event(type, { bubbles: true, cancelable: true })
    Object.defineProperty(event, type === 'paste' ? 'clipboardData' : 'dataTransfer', {
      value: { files: entries, types: entries.length ? ['Files'] : ['text/plain'] }
    })
    wrapper.get('[data-import="target"]').element.dispatchEvent(event)
    await flushPromises()
    return event.defaultPrevented
  }
  expect(await send('paste', [])).toBe(false)
  expect(select).not.toHaveBeenCalled()
  expect(await send('paste', files)).toBe(true)
  expect(await send('drop', files)).toBe(true)
  expect(select).toHaveBeenCalledTimes(2)
  expect(select).toHaveBeenCalledWith({ kind: 'paths', paths: ['/extern/Entwurf.md'], id: '' })
  wrapper.unmount()
})
