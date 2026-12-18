// Die Steuerung eines Clickdummys (user-interface/15): Zustand und Panel stehen im Hash, ein Wechsel schreibt ihn. Lastdaten
// und Randfälle ändern die Daten des Transports und laden darum die Seite neu, ebenso „Zurücksetzen“.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWorkbench, type WorkbenchOptions } from '@clickdummy/workbench'

const options: WorkbenchOptions = {
  states: { liste: 'Liste', dialog: 'Dialog offen' },
  edgeCases: { leer: { label: 'Keine Einträge' } },
  loadData: () => undefined
}
const stops: (() => void)[] = []

function open(hash: string, given: WorkbenchOptions = options) {
  history.replaceState(null, '', `/${hash}`)
  const reload = vi.fn()
  const workbench = createWorkbench(given, reload)
  stops.push(workbench.stop)
  return { workbench, reload }
}
const changeHash = (hash: string): void => {
  history.replaceState(null, '', `/${hash}`)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

beforeEach(() => localStorage.clear())
afterEach(() => stops.splice(0).forEach((stop) => stop()))

describe('createWorkbench', () => {
  it('öffnet den Zustand aus dem Hash, mit `&panel` auch das Panel', () => {
    const { workbench } = open('#dialog&panel')

    expect(workbench.state.value).toBe('dialog')
    expect(workbench.panel.value).toBe(true)
  })

  it('beginnt ohne Hash im ersten angemeldeten Zustand, Panel zu', () => {
    const { workbench } = open('')

    expect(workbench.state.value).toBe('liste')
    expect(workbench.panel.value).toBe(false)
    expect(workbench.load).toBe(false)
  })

  it('schreibt bei einem Wechsel von Zustand oder Panel den Hash', () => {
    const { workbench } = open('')

    workbench.state.value = 'dialog'
    expect(location.hash).toBe('#dialog')
    workbench.panel.value = true
    expect(location.hash).toBe('#dialog&panel')
  })

  it('folgt einem geänderten Hash ohne Neuladen, solange die Daten gleich bleiben', () => {
    const { workbench, reload } = open('#liste')

    changeHash('#dialog&panel')

    expect(workbench.state.value).toBe('dialog')
    expect(workbench.panel.value).toBe(true)
    expect(reload).not.toHaveBeenCalled()
  })

  it('lädt neu, wenn der Hash andere Daten verlangt', () => {
    const { reload } = open('#liste')

    changeHash('#liste&last')

    expect(reload).toHaveBeenCalledOnce()
  })

  it('schaltet die Lastdaten über `#last` und lädt neu', () => {
    const { workbench, reload } = open('#dialog')

    workbench.setLoad(true)

    expect(location.hash).toBe('#dialog&last')
    expect(reload).toHaveBeenCalledOnce()
    expect(open('#dialog&last').workbench.load).toBe(true)
  })

  it('schaltet einen Randfall über den Hash und lädt neu', () => {
    const { workbench, reload } = open('#liste&panel')

    workbench.setEdgeCase('leer', true)

    expect(location.hash).toBe('#liste&leer&panel')
    expect(reload).toHaveBeenCalledOnce()
    expect(open(location.hash).workbench.isOn('leer')).toBe(true)
  })

  it('setzt zurück: leert localStorage und Protokoll, behält Lastdaten und Panel, lädt neu', () => {
    const { workbench, reload } = open('#dialog&leer&last&panel')
    localStorage.setItem('beispiel.gesehen', 'ja')
    workbench.record({ channel: 'environments.forget', payload: '/beispiel/hafen' })

    workbench.reset()

    expect(localStorage.length).toBe(0)
    expect(workbench.log).toEqual([])
    expect(location.hash).toBe('#last&panel')
    expect(reload).toHaveBeenCalledOnce()
  })

  it('nimmt System und Sprache aus dem Hash, sonst aus den Optionen', () => {
    expect(open('', { ...options, host: 'darwin', language: 'de' }).workbench).toEqual(
      expect.objectContaining({ host: 'darwin', language: 'de' })
    )
    expect(open('#host=win32&lang=en', { ...options, host: 'darwin' }).workbench).toEqual(
      expect.objectContaining({ host: 'win32', language: 'en' })
    )
  })

  it('wechselt System und Sprache über den Hash und lädt neu', () => {
    const { workbench, reload } = open('#dialog&panel')

    workbench.setHost('win32')
    expect(location.hash).toBe('#dialog&host=win32&panel')
    workbench.setLanguage('en')
    expect(location.hash).toBe('#dialog&lang=en&panel')
    expect(reload).toHaveBeenCalledTimes(2)
  })

  it('lädt neu, wenn ein geänderter Hash ein anderes System verlangt', () => {
    const { reload } = open('#liste')

    changeHash('#liste&host=linux')

    expect(reload).toHaveBeenCalledOnce()
  })

  it('setzt System und Sprache mit „Zurücksetzen“ auf die Vorgabe zurück', () => {
    const { workbench } = open('#dialog&host=linux&lang=en&panel')

    workbench.reset()

    expect(location.hash).toBe('#panel')
  })

  it('führt das Protokoll mit dem jüngsten Schreibzugriff zuerst', () => {
    const { workbench } = open('')

    workbench.record({ channel: 'environments.forget', payload: '/a' })
    workbench.record({ channel: 'environments.forget', payload: '/b' })

    expect(workbench.log.map((entry) => entry.payload)).toEqual(['/b', '/a'])
  })

  it('kommt ohne Zustände aus: Der Hash trägt dann nur Daten und Panel', () => {
    const { workbench } = open('', {})

    expect(workbench.state.value).toBe('')
    workbench.panel.value = true
    expect(location.hash).toBe('#panel')
  })
})
