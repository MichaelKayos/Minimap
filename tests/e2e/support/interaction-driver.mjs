// Teil des Treibers (`driver.mjs`) für die Gäste der Interaktionsseiten (agent-driven-interactions/03).
/**
 * Der E2E-Einstieg legt einen eigenen Browser-Host mit der Policy der Interaktionsseiten unter
 * `globalThis.__minimapInteractionGuests` ab (`tests/e2e/build/interaction-guests.ts`). Ein Gast
 * gehört zu einer Instanz und wird über die Session ihrer Partition gefunden (der Host vergibt sie aus
 * einem Vorrat, `partitionOf` nennt die zuletzt vergebene): Alle Gäste laden dieselbe Adresse.
 *
 * @param {(fn: (electron: typeof import('electron'), arg: any) => unknown, arg?: unknown) => Promise<any>} main
 *   führt `fn` im Hauptprozess aus (`driver.mjs`)
 * @returns {import('./host.d.ts').Host['interactions']}
 */
export function interactionDriver(main) {
  return {
    open: (instance, root) =>
      main(
        async (electron, [instance, root]) => {
          const { host } = globalThis.__minimapInteractionGuests
          const window = electron.BrowserWindow.getAllWindows().find((open) => !open.isDestroyed())
          if (!window) return { reason: 'gone' }
          const tabId = `interaktion-${instance}`
          const address = { kind: 'file', root, entry: 'index.html', isolation: instance }
          const opened = await host.open({ pageId: window.webContents.id }, { tabId, slot: 0, address })
          if ('documentEpoch' in opened)
            host.place(tabId, { generation: 1, rect: { x: 0, y: 0, width: 480, height: 320 } })
          return opened
        },
        [instance, root]
      ),

    run: (instance, script) =>
      main(
        (electron, [instance, script]) => {
          const name = globalThis.__minimapInteractionGuests.partitionOf(instance)
          const partition = name && electron.session.fromPartition(name)
          const contents = electron.webContents
            .getAllWebContents()
            .find((found) => !found.isDestroyed() && found.session === partition)
          return contents ? contents.executeJavaScript(script, true) : undefined
        },
        [instance, script]
      ),

    runInSubframe: (instance, script) =>
      main(
        (electron, [instance, script]) => {
          const name = globalThis.__minimapInteractionGuests.partitionOf(instance)
          const partition = name && electron.session.fromPartition(name)
          const contents = electron.webContents
            .getAllWebContents()
            .find((found) => !found.isDestroyed() && found.session === partition)
          const frame = contents?.mainFrame.frames[0]
          return frame ? frame.executeJavaScript(script, true) : 'kein Unterrahmen'
        },
        [instance, script]
      ),

    url: (instance) =>
      main((electron, instance) => {
        const name = globalThis.__minimapInteractionGuests.partitionOf(instance)
        const partition = name && electron.session.fromPartition(name)
        const contents = electron.webContents
          .getAllWebContents()
          .find((found) => !found.isDestroyed() && found.session === partition)
        return contents ? contents.getURL() : undefined
      }, instance),

    partitions: (first, second) =>
      main(
        async (electron, [first, second]) => {
          const { partitionOf } = globalThis.__minimapInteractionGuests
          const a = electron.session.fromPartition(partitionOf(first))
          const b = electron.session.fromPartition(partitionOf(second))
          const guestOf = (session) =>
            electron.webContents.getAllWebContents().some((found) => !found.isDestroyed() && found.session === session)
          await a.cookies.set({ url: 'http://127.0.0.1/', name: 'probe', value: first })
          const seen = { a: await a.cookies.get({}), b: await b.cookies.get({}) }
          await a.cookies.remove('http://127.0.0.1/', 'probe')
          return {
            guests: [guestOf(a), guestOf(b)],
            same: a === b,
            defaultSession: a === electron.session.defaultSession || b === electron.session.defaultSession,
            persistent: [a.isPersistent(), b.isPersistent()],
            cookies: { a: seen.a.map((cookie) => cookie.value), b: seen.b.map((cookie) => cookie.value) }
          }
        },
        [first, second]
      ),

    storage: (instance, cookie) =>
      main(
        async (electron, [instance, cookie]) => {
          const name = globalThis.__minimapInteractionGuests.partitionOf(instance)
          if (!name) return undefined
          const session = electron.session.fromPartition(name)
          if (cookie) await session.cookies.set({ url: 'http://127.0.0.1/', name: 'rest', value: cookie })
          const cookies = await session.cookies.get({})
          return { partition: name, cookies: cookies.map((found) => found.value) }
        },
        [instance, cookie]
      ),

    withoutCsp: (instance) =>
      main(async (electron, instance) => {
        const name = globalThis.__minimapInteractionGuests.partitionOf(instance)
        const partition = name && electron.session.fromPartition(name)
        const contents = electron.webContents
          .getAllWebContents()
          .find((found) => !found.isDestroyed() && found.session === partition)
        if (!contents) return false
        await contents.debugger.sendCommand('Page.setBypassCSP', { enabled: true })
        const loaded = new Promise((done) => contents.once('did-finish-load', () => done(true)))
        contents.reload()
        return loaded
      }, instance),

    proposals: () => main(() => JSON.parse(JSON.stringify(globalThis.__minimapInteractionGuests.proposals))),

    restore: (instance, state) =>
      main(
        (_electron, [instance, state]) => void globalThis.__minimapInteractionGuests.restored.set(instance, state),
        [instance, state]
      ),

    memory: (instance) =>
      main((electron, instance) => {
        const name = globalThis.__minimapInteractionGuests.partitionOf(instance)
        const partition = name && electron.session.fromPartition(name)
        const contents = electron.webContents
          .getAllWebContents()
          .find((found) => !found.isDestroyed() && found.session === partition)
        if (!contents) return undefined
        const pid = contents.getOSProcessId()
        const metric = electron.app.getAppMetrics().find((process) => process.pid === pid)
        return metric && { pid, workingSetKb: metric.memory.workingSetSize, privateKb: metric.memory.privateBytes }
      }, instance),

    timedClose: (instance) =>
      main(async (_electron, instance) => {
        const started = Date.now()
        await globalThis.__minimapInteractionGuests.host.close(`interaktion-${instance}`)
        return Date.now() - started
      }, instance),

    close: (instance) =>
      main(
        (_electron, instance) => globalThis.__minimapInteractionGuests.host.close(`interaktion-${instance}`),
        instance
      )
  }
}
