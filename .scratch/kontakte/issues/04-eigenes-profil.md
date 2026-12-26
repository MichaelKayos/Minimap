# 04: Eigenes Profil in den Einstellungen

**What to build:** Ein eigener Abschnitt „Mein Profil“ in der Einstellungsnavigation (E7) mit Name, Kurzname, Rolle, optionaler E-Mail und kurzem Text, gespeichert in den App-Daten.

**Type:** task

**Status:** needs-triage — wartet auf Abnahme des Clickdummys 01

[Plan](../spec.md) V7 · `src/shared/settings.ts`

## Abnahmekriterien

- [ ] Das Profil steht in den Einstellungen und gilt für alle Umgebungen; es wird nicht ins Projekt geschrieben.
- [ ] Der Kurzname wird aus dem Namen vorgeschlagen und als `profileIdSchema` geprüft; ein ungültiger zeigt den Grund als Wort.
- [ ] Gespeicherte Werte werden mit Valibot gelesen, ungültige fallen auf leer zurück.
- [ ] Texte in `src/shared/i18n/de/` und `src/shared/i18n/en/`.

## Comments

- 19.12.2026 · Probebau auf `feature/kontakte-04` angehalten: Der Nutzer klärt zuerst die Anforderungen, gebaut wird danach. Am selben Tag verworfen; der Bau beginnt neu.
