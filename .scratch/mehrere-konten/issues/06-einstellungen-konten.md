---
stage: verify
---
# 06: Einstellungen › Konten

**What to build:** Unter Einstellungen › Anbieter steht eine Kontenliste, in der man Claude-Konten hinzufügt, umbenennt, entfernt und ihren Zustand sieht.

**Type:** task

**Blocked by:** 02, 04, 05

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) Q1, Q2, Q7, Q9, Q13, C2, C4, Kontozustände · [Clickdummy](../prototype/kontenliste/README.md) · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Je Konto zeigt die Liste Namen, Anbieter, Kontozustand als Wort und Kontingentfenster. Eine E-Mail-Adresse zeigt sie nie (Q7).
  - Prüfung: standard · Komponententest, Live-Prüfung · studio
- [x] „Konto hinzufügen“ fragt nach Namen und Ordner, vorgeschlagen ist `~/.claude-<name>`. Einen fehlenden Ordner legt Minimap erst nach Bestätigung leer an. Ein Ordner mit Inhalt wird so übernommen, wie er ist (Q2, Q9).
  - Prüfung: review · Test neuer und vorhandener Ordner · manual
- [x] Namen sind je Anbieter eindeutig und lassen sich umbenennen.
  - Prüfung: standard · Unit-Test · manual
- [x] Solange eine Session des Kontos läuft, lehnt Minimap das Entfernen mit Grund ab. Das erste Konto lässt sich nur umbenennen. Der Ordner bleibt nach dem Entfernen bestehen (Q13).
  - Prüfung: review · Test laufende Session, erstes Konto · manual
- [x] Unter der Liste der Claude-Konten stehen bei mehr als einem Konto zwei Zeilen „Standardkonto“, für alle Ordner und für diesen Ordner, wie im Clickdummy (C2). Gespeichert wird nur in den App-Daten von Minimap (Q15).
  - Prüfung: standard · Komponententest mit einem und mit zwei Konten · studio
- [x] Der Abschnitt „Konten“ steht im Register der Seite Einstellungen zwischen „Vorgaben“ und „Verbindungen und Diagnose“, auch im Filter und im Auswahlfeld des schmalen Fensters. Gebaut aus den Entwürfen des Clickdummys (`SettingsAccounts.vue`, `AccountRow.vue`, `AccountAdd.vue`, `woerter.ts`).
  - Prüfung: standard · Komponententest, Test des Registers · studio
- [x] Alle Texte kommen aus dem Katalog, auf Deutsch und Englisch.
  - Prüfung: standard · Katalogtest · manual

## Comments

2026-12-20: Wartet auf den Clickdummy (05). Nach dessen Abnahme Kriterien abgleichen und an den Autopilot übergeben.

2026-12-20: Clickdummy abgenommen (05), Kriterien abgeglichen (C2, C4). Übergabe an den Autopilot.

2026-12-23: Mit dem Code nach dem Merge von main (`e828d7da6`) abgeglichen, Kriterien und Blocker angepasst (Entwurf, D1 bis D11).

2026-12-23: Gebaut in Welle 3, Prüfung am Ende. Commits `87d4c0ab6`, `dd55d4f9b`, `503088f32`, `fac63c775`, `83a4424b6`. E2E-Journey `konto-hinzufuegen` geschrieben, läuft zuerst in der CI. Codex kommt mit 11 in die Liste. Ollama fehlt in der Liste, weil es dort nichts zu verwalten gibt.

2026-12-24: Prüfung: alle Kriterien erfüllt (`SettingsAccounts.test.ts`, Journey `16-minimap-einstellen/konto-anmelden.e2e.mjs`). In der echten App bei vier Breiten angesehen; dabei behoben: Kontozeilen ragten über die Seitenbreite hinaus (`6db47f5b9`). `CI grün` auf `9f9dceb29` (Lauf 51530868447: Unit-Tests, ganze E2E-Suite und Coverage unter Linux, Plattform-Tests unter Windows; für macOS war bei GitHub kein Rechner frei).
