# 63: Werte eines Prompts vom Agenten vorschlagen lassen

**What to build:** Ein Prompt-Schritt mit deklarierten Ausgaben übernimmt die Werte, die der Agent gemeldet hat, als Vorschlag in den Bestätigungsdialog. Der Mensch prüft und bestätigt, statt abzutippen.

**Type:** task

**Status:** needs-triage

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 3 · Einstieg `src/main/workflows/interactive/index.ts`, `src/shared/workflows/decision.ts`

Als Entwickler, der einen Lauf begleitet, möchte ich Befunde, Commit und Ergebnis eines Agenten nur noch bestätigen, damit keine Angabe beim Abtippen verloren geht.

## Abnahmekriterien

- [ ] Meldet der Agent Werte zu den deklarierten Ausgaben, stehen sie ausgefüllt im Dialog, als Vorschlag des Agenten gekennzeichnet.
  - Prüfung: standard · Komponententest mit Text, Wahrheitswert und Datei · manual
- [ ] Ohne Bestätigung eines Menschen gelangt kein Wert in den Lauf.
  - Prüfung: critical · Test der Laufsteuerung und Ansicht durch einen Menschen · manual
- [ ] Fehlende, falsch typisierte oder nicht deklarierte Werte bleiben leer; der Dialog funktioniert wie heute.
  - Prüfung: standard · Unit-Test der Auswertung · manual
- [ ] Der Weg funktioniert ohne Hooks und ohne Änderung an der Konfiguration des Agenten (ADR 0028) und für mehr als einen Anbieter.
  - Prüfung: review · Vergleich mit ADR 0028 · manual

## Comments
