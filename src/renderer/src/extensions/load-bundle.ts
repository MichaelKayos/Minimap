/**
 * Lädt das Renderer-Bündel einer Nutzer-Erweiterung als ES-Modul über das eigene Protokoll (erweiterungen/10, Q14).
 * Vorher legt der Store `user-extensions` die gemeinsamen Bibliotheken bereit, auf die der Hauptprozess die Importe
 * des Bündels umbiegt (`src/shared/extension-api/hosting.ts`). Erst beim ersten Gebrauch (Q17).
 */
export const loadBundle = (url: string): Promise<unknown> => import(/* @vite-ignore */ url)
