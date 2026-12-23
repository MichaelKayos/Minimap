// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Wie die API einen Ereigniskanal abonniert (`createApi` in `./client.ts`, `eventsApi` in `./events/subscribe.ts`).
 * Eine eigene Datei, damit das Typenpaket der Erweiterungen (`packages/extension-api/`, erweiterungen/34) den Client
 * der Oberfläche mit Host und Katalog nicht mitbringt.
 */
/** Meldet einen Abonnenten für einen Ereigniskanal an und gibt das Abmelden zurück. */
export type Listen = (channel: string, listener: (value: unknown) => void) => () => void;
