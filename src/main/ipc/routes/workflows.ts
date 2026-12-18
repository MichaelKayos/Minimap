import { workflows } from '../../../shared/contract/workflows'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Connection } from '../../ports/connection'
import { createWorkflowLibrary, createWorkflowTransfer } from '../../workflows'
import { readAgentProfile } from '../../agent-profiles'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

export function routeWorkflows(
  router: AppRouter,
  files: EnvironmentFiles,
  registry: Pick<WindowRegistry, 'environmentOf'>
) {
  const path = environmentPathIn(registry)
  const project = (sender: Connection) => createWorkflowLibrary(files, path(sender))
  // Eine Vergabe der Workflow- und Versionskennungen je Projekt, auch bei mehreren Fenstern.
  const pending = new Map<string, Promise<unknown>>()
  function change<T>(sender: Connection, run: (library: ReturnType<typeof project>) => Promise<T>) {
    const root = path(sender)
    const previous = pending.get(root) ?? Promise.resolve()
    const result = previous.then(() => run(createWorkflowLibrary(files, root)))
    const done = () => {
      if (pending.get(root) === tail) pending.delete(root)
    }
    const tail = result.then(done, done)
    pending.set(root, tail)
    return result
  }
  function transfer(sender: Connection) {
    const root = path(sender)
    return createWorkflowTransfer(files, root, async (id) => {
      const result = await readAgentProfile(files, root, id)
      return 'profile' in result && !!result.profile
    })
  }
  return router.area(workflows, {
    inspect: ({ text }, sender) => transfer(sender).inspect(text),
    exportFile: (input, sender) => transfer(sender).exportFile(input),
    importDraft: (input, sender) => {
      const service = transfer(sender)
      return change(sender, () => service.importDraft(input))
    },
    list: (_, sender) => project(sender).list(),
    open: (input, sender) => project(sender).open(input),
    version: (input, sender) => project(sender).version(input),
    create: (input, sender) => change(sender, (lib) => lib.create(input)),
    save: (input, sender) => change(sender, (lib) => lib.save(input)),
    copy: (input, sender) => change(sender, (lib) => lib.copy(input)),
    rename: (input, sender) => change(sender, (lib) => lib.rename(input)),
    restore: (input, sender) => change(sender, (lib) => lib.restore(input)),
    publish: (input, sender) => change(sender, (lib) => lib.publish(input)),
    archive: (input, sender) => change(sender, (lib) => lib.archive(input)),
    remove: (input, sender) => change(sender, (lib) => lib.remove(input))
  })
}
