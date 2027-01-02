/**
 * Die Gruppen des Eventkatalogs in seiner Folge (agenten-zugriff/79, K2). `extensions` gehört den eigenen Ereignissen der
 * Nutzer-Erweiterungen; die des Kerns und der Kern-Erweiterungen stehen in den anderen. Eigene Datei ohne Import, damit
 * eine Operation sie nennen kann, ohne die Ereignisse des Kerns (`src/shared/contract/events/`) zu kennen.
 */
export const EVENT_GROUPS = ['sessions', 'work', 'code', 'workflows', 'pages', 'app', 'extensions'] as const
