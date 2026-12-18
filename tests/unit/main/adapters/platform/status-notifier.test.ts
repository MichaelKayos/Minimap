/**
 * Ob unter Linux ein Statusbereich antwortet (app-rahmen/81): Nur wenn
 * `org.kde.StatusNotifierWatcher` am Session-DBus einen Besitzer hat, gilt der
 * Tray als vorhanden. Antworten aus `fixtures/app-rahmen/status-notifier.json`.
 */
import { describe, expect, it, vi } from 'vitest'
import fixture from '@fixtures/app-rahmen/status-notifier.json'
import { nameHasOwner, statusNotifierWatched, type RunDbus } from '@src/main/adapters/platform/status-notifier'

describe('nameHasOwner', () => {
  it.each(fixture.cases)('$name', ({ output, owner }) => {
    expect(nameHasOwner(output)).toBe(owner)
  })
})

describe('statusNotifierWatched', () => {
  it('fragt mit gdbus den Session-DBus nach dem Besitzer des Watchers', async () => {
    const run = vi.fn<RunDbus>(async () => '(true,)\n')
    expect(await statusNotifierWatched(run)).toBe(true)
    expect(run).toHaveBeenCalledOnce()
    expect(run).toHaveBeenCalledWith('gdbus', [
      'call',
      '--session',
      '--dest',
      'org.freedesktop.DBus',
      '--object-path',
      '/org/freedesktop/DBus',
      '--method',
      'org.freedesktop.DBus.NameHasOwner',
      'org.kde.StatusNotifierWatcher'
    ])
  })

  it('nimmt eine eindeutige Antwort von gdbus, auch ein Nein, ohne zweiten Aufruf', async () => {
    const run = vi.fn<RunDbus>(async () => '(false,)\n')
    expect(await statusNotifierWatched(run)).toBe(false)
    expect(run).toHaveBeenCalledOnce()
  })

  it('fällt auf dbus-send zurück, wenn gdbus fehlt oder scheitert', async () => {
    const run = vi.fn<RunDbus>(async (file) =>
      file === 'gdbus'
        ? undefined
        : 'method return time=1 sender=x -> destination=y serial=3 reply_serial=2\n   boolean true\n'
    )
    expect(await statusNotifierWatched(run)).toBe(true)
    expect(run).toHaveBeenLastCalledWith('dbus-send', [
      '--session',
      '--print-reply',
      '--dest=org.freedesktop.DBus',
      '/org/freedesktop/DBus',
      'org.freedesktop.DBus.NameHasOwner',
      'string:org.kde.StatusNotifierWatcher'
    ])
  })

  it('gilt ohne Werkzeug, nach der Zeitgrenze oder bei unklarer Antwort als ohne Statusbereich', async () => {
    expect(await statusNotifierWatched(async () => undefined)).toBe(false)
    expect(await statusNotifierWatched(async () => 'Müll')).toBe(false)
    expect(await statusNotifierWatched(async () => '')).toBe(false)
  })
})
