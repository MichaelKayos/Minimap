/**
 * Der Katalog der Vorlagenvariablen für das Fenster (cli-aufrufe/38): die Beispielwerte aus der Umgebung des Fensters,
 * nur lesend. Ohne Umgebung scheitert die Anfrage wie jede andere des Fensters (`gone`).
 */
import { templateVariables as contract } from '../../../shared/contract/template-variables'
import type { PathPlatform } from '../../../shared/path-containment'
import type { Disposable } from '../../ports/disposable'
import type { WindowRegistry } from '../../ports/window-registry'
import { readTemplateExample } from '../../sessions'
import type { ExampleReads } from '../../ports/git-reads'
import type { AppRouter } from '../sender'
import { environmentPathIn } from './window'

export function routeTemplateVariables(
  router: AppRouter,
  gitCli: ExampleReads,
  registry: Pick<WindowRegistry, 'environmentOf'>,
  platform: PathPlatform
): Disposable {
  const environmentPathOf = environmentPathIn(registry)
  return router.area(contract, {
    example: (_input, sender) => readTemplateExample(gitCli, environmentPathOf(sender), platform)
  })
}
