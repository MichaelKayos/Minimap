# 04: Eigenes Profil in den Einstellungen

**What to build:** Ein Abschnitt „Mein Profil“ in den Einstellungen mit Name, Kurzname, Rolle, optionaler E-Mail und kurzem Text, gespeichert in den App-Daten.

**Type:** task

**Status:** ready-for-agent

[Plan](../spec.md) K9 · `src/shared/settings.ts`

## Abnahmekriterien

- [ ] Das Profil steht in den Einstellungen und gilt für alle Umgebungen; es wird nicht ins Projekt geschrieben.
- [ ] Der Kurzname wird aus dem Namen vorgeschlagen und als `profileIdSchema` geprüft; ein ungültiger zeigt den Grund als Wort.
- [ ] Gespeicherte Werte werden mit Valibot gelesen, ungültige fallen auf leer zurück.
- [ ] Texte in `src/shared/i18n/de/` und `src/shared/i18n/en/`.

## Comments
