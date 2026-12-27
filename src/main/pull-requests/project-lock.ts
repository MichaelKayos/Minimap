/** Je Projekt höchstens ein schreibender Vorgang. Lesen braucht ihn nicht: Es nimmt den zuletzt gespeicherten Stand. */
export function createProjectLock() {
  const held = new Map<string, Promise<void>>()

  async function hold<T>(project: string, work: () => Promise<T>): Promise<T> {
    let release = () => {}
    held.set(project, new Promise((resolve) => (release = resolve)))
    try {
      return await work()
    } finally {
      held.delete(project)
      release()
    }
  }

  return {
    held: (project: string): boolean => held.has(project),

    /** `undefined`, wenn schon ein Vorgang läuft. */
    now: <T>(project: string, work: () => Promise<T>): Promise<T> | undefined =>
      held.has(project) ? undefined : hold(project, work),

    /** Wartet, bis kein Vorgang mehr läuft. */
    async next<T>(project: string, work: () => Promise<T>): Promise<T> {
      while (held.has(project)) await held.get(project)
      return hold(project, work)
    }
  }
}
