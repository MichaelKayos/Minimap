import type { Disposable } from '../../page/window-scope'

/** Ein `Disposable` für viele, das Jüngste zuerst. */
export function disposeAll(all: readonly Disposable[]): Disposable {
  return { dispose: () => [...all].reverse().forEach((one) => one.dispose()) }
}
