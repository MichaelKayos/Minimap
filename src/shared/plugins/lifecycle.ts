/** Fortschritt eines zugelassenen Teils. Sperren und Fehler haben eigene Gründe und gehen dieser Anzeige vor. */
export const PLUGIN_LIFECYCLE = ['registered', 'ready', 'active'] as const
export type PluginLifecycle = (typeof PLUGIN_LIFECYCLE)[number]
