import { workflows } from '../../../shared/contract/workflows'
import type { EnvironmentFiles } from '../../ports/environment-files'
import type { WindowRegistry } from '../../ports/window-registry'
import type { Connection } from '../../ports/connection'
import { processLanguage } from '../../../shared/i18n/current'
import { createWorkflowLibrary, createWorkflowSkills, createWorkflowTransfer } from '../../workflows'
import { readAgentProfile } from '../../agent-profiles'
import type { Language } from '../../../shared/i18n'
import type { Serially } from '../../../shared/util/serially'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

export function routeWorkflows(
  router: AppRouter,
  files: EnvironmentFiles,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  serially: Serially
) {
  const path = environmentPathIn(registry)
  const project = (sender: Connection) => createWorkflowLibrary(files, path(sender))
  /**
   * Eine Vergabe der Workflow- und Versionskennungen je Projekt, auch bei mehreren Fenstern. Dieselbe
   * Warteschlange nimmt die Einrichtung für den Standard-Skill (`routeSetup`), damit zwei Schreibvorgänge
   * in einen Skill-Ordner nie verschränkt laufen.
   */
  function change<T>(sender: Connection, run: (library: ReturnType<typeof project>) => Promise<T>) {
    const root = path(sender)
    return serially(root, () => run(createWorkflowLibrary(files, root)))
  }
  function transfer(sender: Connection) {
    const root = path(sender)
    return createWorkflowTransfer(files, root, async (id) => {
      const result = await readAgentProfile(files, root, id)
      return 'profile' in result && !!result.profile
    })
  }
  /** Skills (workflows/31): ohne Umgebung `folder-not-open`, ohne zu lesen; Schreiben nacheinander je Projekt. */
  const notOpen = { reason: 'folder-not-open' } as const
  function skills(sender: Connection) {
    const root = registry.environmentOf(sender)?.path
    if (!root) return undefined
    const library = createWorkflowLibrary(files, root)
    const published = async (id: string, version: string) => {
      const found = await library.version({ id, version })
      return 'reason' in found ? undefined : found.definition
    }
    return createWorkflowSkills({ files, published }, root)
  }
  const language = <T extends { language?: Language }>(input: T) => ({
    ...input,
    language: input.language ?? processLanguage()
  })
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
    remove: (input, sender) => change(sender, (lib) => lib.remove(input)),
    skillState: async (input, sender) => (await skills(sender)?.status(language(input))) ?? notOpen,
    skillWrite: (input, sender) => {
      const service = skills(sender)
      return service ? change(sender, () => service.write(language(input))) : Promise.resolve(notOpen)
    },
    skillRename: (input, sender) => {
      const service = skills(sender)
      return service ? change(sender, () => service.rename(language(input))) : Promise.resolve(notOpen)
    },
    skillRemove: (input, sender) => {
      const service = skills(sender)
      return service ? change(sender, () => service.remove(input)) : Promise.resolve(notOpen)
    }
  })
}
