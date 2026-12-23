/**
 * Der Stand einer Arbeitskopie für `api.git.state` (architecture/132, Q21): derselbe Blick wie der Wächter des
 * Checkouts (`readCheckoutLook`, ein `git status` und die Marken im Git-Ordner), dieselben Kennungen und Wörter wie
 * `git.*`. Nur Lesen; ein Ergebnis oder ein Grund aus einer geschlossenen Menge, nie eine Ausnahme. Den Zugang zu Git
 * bekommt die Route über `ExtensionApiParts.git`; architecture/134 setzt dort den einen Port `Git` ein.
 */
import path from 'node:path'
import * as v from 'valibot'
import { checkoutState } from '../../shared/git/checkout-ids'
import { folderOfCheckout } from './checkout-ids'
import { gitUsable, readCheckoutLook, type CheckoutSources } from './checkout-watch'

type CheckoutState = v.InferOutput<typeof checkoutState>

/** Warum der Stand fehlt; `unknown-environment` prüft die Route, bevor sie liest. */
type CheckoutStateReason = 'no-git' | 'not-a-repository' | 'unknown-checkout' | 'failed'

type CheckoutStateRead = { value: CheckoutState } | { reason: CheckoutStateReason }

/**
 * Liest die Arbeitskopie `checkout` des Repositorys der Umgebung, ohne `checkout` die Umgebung selbst. `failed`, wenn
 * `git status` scheitert oder der Stand nicht feststeht (ein anderes `git` hält die Sperre des Index, eine Operation
 * schreibt noch): Ein Zwischenstand geht nicht hinaus.
 */
export async function readCheckoutState(
  environment: string,
  checkout: string | undefined,
  sources: CheckoutSources,
  paths: path.PlatformPath = path
): Promise<CheckoutStateRead> {
  if (!(await gitUsable(sources.cli).catch(() => false))) return { reason: 'no-git' }
  const found = await folderOfCheckout(environment, checkout, sources.files, paths)
  if ('reason' in found) return found
  const look = await readCheckoutLook(found.folder, sources, paths).catch(() => null)
  if (!look?.facts)
    return { reason: look === null && (await missing(found.folder, sources)) ? 'unknown-checkout' : 'failed' }
  // Was der Ordner selbst sagt, muss die gefragte Arbeitskopie sein: Ein Eintrag unter `.git/worktrees/` kann auf einen
  // Ordner zeigen, der inzwischen etwas anderes ist.
  if (look.facts.checkout !== found.checkout) return { reason: 'unknown-checkout' }
  const parsed = v.safeParse(checkoutState, look.facts)
  return parsed.success ? { value: parsed.output } : { reason: 'failed' }
}

/** Fehlt der Ordner eines Worktrees, ist die Arbeitskopie weg, nicht Git gescheitert. */
async function missing(folder: string, { files }: CheckoutSources): Promise<boolean> {
  return (await files.kind(folder)) !== 'directory'
}
