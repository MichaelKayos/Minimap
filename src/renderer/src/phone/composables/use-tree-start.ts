/**
 * Ein neuer Chat aus dem Gespräch (remote-control/70, 71): abzweigen oder Zweige zu einem Konzept zusammenführen. Er
 * beginnt mit den Vorgaben des Geräts; was davon geht, sagt das Angebot des Rechners erst beim Absenden.
 */
import { providerOfInstance } from '../../../../shared/accounts/instance'
import type { RemoteRow, RemoteStart } from '../../../../shared/remote'
import { readOffer, type StartProblem } from '../api/starts'
import type { Attached } from '../api/sessions'
import { chosen } from '../start/start-choice'
import { useConnection } from './use-connection'
import { treeForm, type useNewSession } from './use-new-session'
import type { Defaults } from './use-start-defaults'

/** Woraus er entsteht, was darin zuerst steht, und ob daraus ein Konzept wird. */
interface TreeStart extends Partial<Attached> {
  branches: NonNullable<RemoteStart['branches']>
  prompt: string
  concept?: true
}

/** Einmal je Seite; `defaults`: die Vorgaben, die sie selbst bereitstellt. */
export function useTreeStart(start: ReturnType<typeof useNewSession>['start'], { defaults }: Defaults) {
  const { send } = useConnection()

  /** `at`: der Chat, bei dem das Eingabefeld steht. `true`: Der neue hat begonnen. */
  return (at: RemoteRow, { branches, prompt, concept, images = [], files = [] }: TreeStart): Promise<boolean> =>
    start(async (): Promise<Omit<RemoteStart, 'request'> | StartProblem> => {
      if (at.projectId === undefined) return { reason: 'closed' }
      const offer = await readOffer(send, at.projectId)
      if ('reason' in offer) return { reason: 'unavailable' }
      // Das ganze Gespräch geht mit: nie ungefragt an einen anderen Anbieter.
      const same = offer.providers.find(({ id }) => providerOfInstance(id) === providerOfInstance(at.provider))
      const provider = defaults.value.provider ?? same?.id ?? at.provider
      const choice = chosen(offer, { ...defaults.value, provider, folder: concept ? 'idea' : 'main' }, true)
      if (!choice || (concept && choice.folder !== 'idea')) return { reason: 'unavailable' }
      return {
        ...choice,
        folder: concept ? 'idea' : 'branch',
        project: at.projectId,
        prompt,
        branches,
        ...(images.length && { images: [...images] }),
        ...(files.length && { files: [...files] })
      }
    }, treeForm(at.id))
}
