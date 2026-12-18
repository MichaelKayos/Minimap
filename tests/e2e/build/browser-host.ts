import type { AppParts } from '../../../src/main/app/app-parts'

/** In beiden Stufen darf der Treiber über host.browser auf die echten Gäste zugreifen. */
export function observableBrowserHost(create: AppParts['browserHost']): AppParts['browserHost'] {
  return (log, consoleLine) => {
    const browserHost = create(log, consoleLine)
    Object.assign(globalThis, { __minimapBrowserHost: browserHost })
    return browserHost
  }
}
