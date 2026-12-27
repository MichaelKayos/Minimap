/**
 * Welche Freigaben des Nutzers für eine Frage gerade gelten (agent-driven-interactions/21): Die Vorschau der Übergabe
 * nennt sie, weil sie mit der Übergabe enden. Dateikopien und Netz hängen an Fassung und Session und gelten für die
 * Session des neuen Empfängers nicht; die Live-Übertragung hängt nur an der Fassung und endet ausdrücklich
 * (`core.live.release` in `index.ts`).
 */
import type { FileDecision } from '../../../../shared/interactions/file-access'
import type { Interaction } from '../../../../shared/interactions/interaction'
import type { ReleasedGrant } from '../../../../shared/interactions/handover-preview'
import type { FileGrants, LiveGrants, NetworkGrants } from '../../../interaction-frame'

interface Grants {
  live: Pick<LiveGrants, 'fieldsOf'>
  fileGrants?: Pick<FileGrants, 'items'> | undefined
  networkGrants?: Pick<NetworkGrants, 'items'> | undefined
}

const granted = (items: readonly { decision: FileDecision | 'ask' }[]): boolean =>
  items.some(({ decision }) => decision === 'once' || decision === 'interaction')

const RELEASE_ORDER = ['files', 'network', 'live'] as const

const filesGranted = async (grants: Grants, interaction: Interaction): Promise<boolean> =>
  grants.fileGrants ? granted(await grants.fileGrants.items(interaction)) : false

const networkGranted = (grants: Grants, interaction: Interaction): boolean =>
  grants.networkGrants ? granted(grants.networkGrants.items(interaction)) : false

export async function releasedGrants(grants: Grants, interaction: Interaction): Promise<ReleasedGrant[]> {
  const held: Record<(typeof RELEASE_ORDER)[number], boolean> = {
    files: await filesGranted(grants, interaction),
    network: networkGranted(grants, interaction),
    live: grants.live.fieldsOf(interaction) !== undefined
  }
  return RELEASE_ORDER.filter((grant) => held[grant])
}
