/**
 * Feste Werte rund um den Erweiterungs-Host-Prozess (erweiterungen/12), für Kern, Host und Einstieg der App.
 */

/**
 * Wie der Host endet, wenn der Kern ihn wegen `slow-consumer` trennte (erweiterungen/15): Er startet neu, ohne dass es
 * als Absturz zählt. Jeder andere Code, mit dem er von selbst endet, gilt als Absturz.
 */
export const SLOW_CONSUMER_EXIT = 75

/**
 * So lange darf `activate` eines Haupt-Teils dauern (erweiterungen/12). Danach ist er `load-failed`, und die übrigen
 * starten weiter: Eine Erweiterung, die wartet, hält die anderen nicht auf.
 */
export const HOST_ACTIVATE_MS = 10_000

/** Der Schalter der Kommandozeile für den abgesicherten Start ohne Erweiterungen von Nutzern (Q23). */
export const SAFE_MODE_SWITCH = '--safe-mode'
