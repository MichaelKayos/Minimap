/**
 * Renderer-Bündel von Nutzer-Erweiterungen laden über das eigene Protokoll (erweiterungen/10, Q14, Architektur §7):
 * Jede Datei einer Erweiterung hat die Adresse `minimap-extension://<id>/<datei>`; die CSP des Fensters lässt Skripte
 * nur von dort zu (`script-src`). Der Renderer bleibt abgeschottet (`sandbox`, kein Node).
 *
 * Gemeinsame Bibliotheken kommen vom Host: Ein Bündel importiert `vue`, `pinia` und `@minimap/extension-api`, statt
 * sie einzubauen. Beim Ausliefern biegt der Hauptprozess diese Importe auf `minimap-extension://host/<name>.js` um
 * (`hostedImports`); dort liegt ein kleines Modul, das die Exporte des Fensters weitergibt (`sharedModuleSource`).
 * Das Fenster legt sie vorher unter `Symbol.for('minimap.shared')` ab (`renderer/src/extensions/shared-modules.ts`).
 * So läuft eine Erweiterung mit derselben Vue-Instanz wie die App und folgt ihrer Version (Q14).
 *
 * Ohne Node und Vue: Hauptprozess und Oberfläche lesen dieselben Adressen.
 */
import { CLI_NAME } from '../plugins/define'

export const EXTENSION_SCHEME = 'minimap-extension'

/** Der Name unter dem Schema, unter dem die gemeinsamen Module liegen; als `id` einer Erweiterung reserviert. */
export const SHARED_HOST = 'host'

/** Die gemeinsamen Module und ihre Datei unter `host`. */
export const SHARED_MODULES = {
  vue: 'vue.js',
  pinia: 'pinia.js',
  '@minimap/extension-api': 'extension-api.js'
} as const

export type SharedModule = keyof typeof SHARED_MODULES

/** Wo das Fenster die gemeinsamen Module ablegt: `globalThis[SHARED_KEY][name]`. */
export const SHARED_KEY = 'minimap.shared'

/**
 * Die benannten Exporte jedes gemeinsamen Moduls. Ein Modul aus ESM braucht seine Namen beim Übersetzen; ein Test
 * hält die Listen gleich mit den Bibliotheken des Hosts (`hosting.test.ts`).
 */
export const SHARED_EXPORTS: Readonly<Record<SharedModule, readonly string[]>> = {
  vue: [
    'BaseTransition',
    'BaseTransitionPropsValidators',
    'Comment',
    'DeprecationTypes',
    'EffectScope',
    'ErrorCodes',
    'ErrorTypeStrings',
    'Fragment',
    'KeepAlive',
    'ReactiveEffect',
    'Static',
    'Suspense',
    'Teleport',
    'Text',
    'TrackOpTypes',
    'Transition',
    'TransitionGroup',
    'TriggerOpTypes',
    'VueElement',
    'assertNumber',
    'callWithAsyncErrorHandling',
    'callWithErrorHandling',
    'camelize',
    'capitalize',
    'cloneVNode',
    'compatUtils',
    'compile',
    'computed',
    'createApp',
    'createBlock',
    'createCommentVNode',
    'createElementBlock',
    'createElementVNode',
    'createHydrationRenderer',
    'createPropsRestProxy',
    'createRenderer',
    'createSSRApp',
    'createSlots',
    'createStaticVNode',
    'createTextVNode',
    'createVNode',
    'customRef',
    'defineAsyncComponent',
    'defineComponent',
    'defineCustomElement',
    'defineEmits',
    'defineExpose',
    'defineModel',
    'defineOptions',
    'defineProps',
    'defineSSRCustomElement',
    'defineSlots',
    'devtools',
    'effect',
    'effectScope',
    'getCurrentInstance',
    'getCurrentScope',
    'getCurrentWatcher',
    'getTransitionRawChildren',
    'guardReactiveProps',
    'h',
    'handleError',
    'hasInjectionContext',
    'hydrate',
    'hydrateOnIdle',
    'hydrateOnInteraction',
    'hydrateOnMediaQuery',
    'hydrateOnVisible',
    'initCustomFormatter',
    'initDirectivesForSSR',
    'inject',
    'isMemoSame',
    'isProxy',
    'isReactive',
    'isReadonly',
    'isRef',
    'isRuntimeOnly',
    'isShallow',
    'isVNode',
    'markRaw',
    'mergeDefaults',
    'mergeModels',
    'mergeProps',
    'nextTick',
    'nodeOps',
    'normalizeClass',
    'normalizeProps',
    'normalizeStyle',
    'onActivated',
    'onBeforeMount',
    'onBeforeUnmount',
    'onBeforeUpdate',
    'onDeactivated',
    'onErrorCaptured',
    'onMounted',
    'onRenderTracked',
    'onRenderTriggered',
    'onScopeDispose',
    'onServerPrefetch',
    'onUnmounted',
    'onUpdated',
    'onWatcherCleanup',
    'openBlock',
    'patchProp',
    'popScopeId',
    'provide',
    'proxyRefs',
    'pushScopeId',
    'queuePostFlushCb',
    'reactive',
    'readonly',
    'ref',
    'registerRuntimeCompiler',
    'render',
    'renderList',
    'renderSlot',
    'resolveComponent',
    'resolveDirective',
    'resolveDynamicComponent',
    'resolveFilter',
    'resolveTransitionHooks',
    'setBlockTracking',
    'setDevtoolsHook',
    'setTransitionHooks',
    'shallowReactive',
    'shallowReadonly',
    'shallowRef',
    'ssrContextKey',
    'ssrUtils',
    'stop',
    'toDisplayString',
    'toHandlerKey',
    'toHandlers',
    'toRaw',
    'toRef',
    'toRefs',
    'toValue',
    'transformVNodeArgs',
    'triggerRef',
    'unref',
    'useAttrs',
    'useCssModule',
    'useCssVars',
    'useHost',
    'useId',
    'useModel',
    'useSSRContext',
    'useShadowRoot',
    'useSlots',
    'useTemplateRef',
    'useTransitionState',
    'vModelCheckbox',
    'vModelDynamic',
    'vModelRadio',
    'vModelSelect',
    'vModelText',
    'vShow',
    'version',
    'warn',
    'watch',
    'watchEffect',
    'watchPostEffect',
    'watchSyncEffect',
    'withAsyncContext',
    'withCtx',
    'withDefaults',
    'withDirectives',
    'withKeys',
    'withMemo',
    'withModifiers',
    'withScopeId'
  ],
  pinia: [
    'MutationType',
    'acceptHMRUpdate',
    'createPinia',
    'defineStore',
    'disposePinia',
    'getActivePinia',
    'getStores',
    'mapActions',
    'mapGetters',
    'mapState',
    'mapStores',
    'mapWritableState',
    'piniaSymbol',
    'setActivePinia',
    'setMapStoreSuffix',
    'shouldHydrate',
    'skipHydrate',
    'storeToRefs'
  ],
  '@minimap/extension-api': ['defineExtension']
}

/**
 * Die Adresse einer Datei im Ordner der Erweiterung `id`. Aus einem vertrauten Ordner trägt der Name die Umgebung mit
 * (`<id>.<scope>`, erweiterungen/11): Zwei Fenster können verschiedene Ordner mit derselben `id` zeigen. Relative Importe
 * eines Bündels bleiben so in ihrer Umgebung.
 */
export const extensionUrl = (id: string, entry: string, scope?: string): string =>
  `${EXTENSION_SCHEME}://${scope ? `${id}.${scope}` : id}/${entry}`

/** Die Kennung einer Umgebung in den Adressen: vom Lader vergeben, klein, ohne Punkt. */
const SCOPE = /^[a-z0-9]+$/

const sharedUrl = (name: SharedModule): string => extensionUrl(SHARED_HOST, SHARED_MODULES[name])

type Target =
  | { readonly kind: 'file'; readonly id: string; readonly scope?: string; readonly entry: string }
  | { readonly kind: 'shared'; readonly name: SharedModule }

/** Ein Schritt eines Pfads: nicht leer, nicht `.` oder `..`, ohne `\\` und Nullbyte. */
const isStep = (step: string): boolean => step !== '' && step !== '.' && step !== '..' && !/[\\\0]/.test(step)

/** Was hinter einer Adresse des Schemas liegt; `undefined` für alles andere und jeden Pfad nach draußen. */
export function targetOf(url: string): Target | undefined {
  let parsed: URL
  let path: string
  try {
    parsed = new URL(url)
    path = decodeURIComponent(parsed.pathname).replace(/^\//, '')
  } catch {
    return undefined
  }
  if (parsed.protocol !== `${EXTENSION_SCHEME}:` || !path.split('/').every(isStep)) return undefined
  if (parsed.host === SHARED_HOST) {
    const name = (Object.keys(SHARED_MODULES) as SharedModule[]).find((one) => SHARED_MODULES[one] === path)
    return name && { kind: 'shared', name }
  }
  const [id = '', scope, ...rest] = parsed.host.split('.')
  if (!CLI_NAME.test(id) || rest.length > 0) return undefined
  if (scope === undefined) return { kind: 'file', id, entry: path }
  return SCOPE.test(scope) ? { kind: 'file', id, scope, entry: path } : undefined
}

/** Ein Import eines gemeinsamen Moduls: `from "vue"`, `import "vue"`, `import("vue")`. */
const SHARED_IMPORT = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(vue|pinia|@minimap\/extension-api)\2/g

/** Ein Bündel mit den Importen der gemeinsamen Module auf die Adressen des Hosts. */
export const hostedImports = (code: string): string =>
  code.replace(SHARED_IMPORT, (_all, before: string, _quote, name: SharedModule) => `${before}"${sharedUrl(name)}"`)

/** Das Modul, das die Exporte des Fensters für `name` weitergibt. */
export function sharedModuleSource(name: SharedModule): string {
  return [
    `const shared = globalThis[Symbol.for(${JSON.stringify(SHARED_KEY)})]?.[${JSON.stringify(name)}] ?? {};`,
    'export default shared.default ?? shared;',
    `export const { ${SHARED_EXPORTS[name].join(', ')} } = shared;`
  ].join('\n')
}
