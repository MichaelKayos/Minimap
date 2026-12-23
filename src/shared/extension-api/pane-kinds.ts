/**
 * Inhaltsarten der Felder aus Nutzer-Erweiterungen (erweiterungen/24): was ein Renderer-Bündel zu
 * `contributes.paneKinds` seines Manifests bringen muss, und die Werte, die eine Ansicht als `mode` melden darf.
 * Ohne Node und Vue.
 */
import * as v from 'valibot'
import { asObject } from '../util/as-object'
import type { ExtensionPaneKind, PaneViewMode } from './api'
import type { ExtensionManifest } from './manifest'

/** Die Stände einer Ansicht; was sie sonst meldet, nimmt der Host nicht an (fremde Daten). */
const PANE_VIEW_MODES = [
  'loading',
  'edit',
  'readOnly',
  'invalidAtStart',
  'tooLarge',
  'unavailable'
] as const satisfies readonly PaneViewMode[]

const paneKindSchema = v.looseObject({
  component: v.union([v.looseObject({}), v.function()]),
  notice: v.string()
})

/** Die Ansicht einer Art, wie das Bündel sie gibt, wenn sie die Form hat; sonst keine. */
export const bundledPaneKind = (impl: unknown): ExtensionPaneKind | undefined =>
  v.is(paneKindSchema, impl) ? impl : undefined

/** Ob `mode` ein Stand ist, den der Host annimmt. */
export const isPaneViewMode = (mode: unknown): mode is PaneViewMode => v.is(v.picklist(PANE_VIEW_MODES), mode)

/**
 * Die Arten aus `contributes.paneKinds`, zu denen das Bündel keine Ansicht bringt: ohne Komponente, ohne `notice`
 * oder mit einem `notice`, der nicht in `messages.en` steht. Leer, wenn alles da ist.
 */
export function missingPaneKinds(
  manifest: Pick<ExtensionManifest, 'contributes' | 'messages'>,
  module: { readonly paneKinds?: unknown }
): string[] {
  const views = asObject(module.paneKinds)
  return Object.keys(manifest.contributes.paneKinds).filter((kind) => {
    const view = Object.hasOwn(views, kind) ? views[kind] : undefined
    return !v.is(paneKindSchema, view) || !Object.hasOwn(manifest.messages.en, view.notice)
  })
}
