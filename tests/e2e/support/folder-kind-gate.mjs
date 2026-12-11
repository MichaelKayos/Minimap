/** Hält das nächste Ergebnis der echten Typprüfung für genau diesen Eintrag zurück. */
export async function holdFolderKind(main, folder) {
  await main((_electron, folder) => {
    const { files } = globalThis.__minimapHost
    const original = files.kind
    let unblock
    const wait = new Promise((resolve) => (unblock = resolve))
    const gate = {
      started: false,
      release: () => {
        files.kind = original
        unblock()
      }
    }
    globalThis.__minimapFolderKindGate = gate
    files.kind = async (environment, entry) => {
      const result = await original(environment, entry)
      if (entry === folder && !gate.started) {
        gate.started = true
        await wait
      }
      return result
    }
  }, folder)
  return {
    started: () => main(() => Boolean(globalThis.__minimapFolderKindGate?.started)),
    release: () =>
      main(async () => {
        globalThis.__minimapFolderKindGate?.release()
        delete globalThis.__minimapFolderKindGate
        await new Promise((resolve) => setImmediate(resolve))
      })
  }
}
