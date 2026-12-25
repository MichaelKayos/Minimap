# 82: Vorlage „Fortschritt eines Laufs“

**What to build:** Eine Standardvorlage der App, mit der ein Agent den Fortschritt eines Workflow-Laufs auf einer Interaktionsseite zeigt: die Schritte mit Zustandswort, der aktuelle Schritt und am Ende das Ergebnis. Der Abschnitt „Wenn Minimap läuft“ eines Workflow-Skills (workflows/33) legt sie je Lauf einmal an und aktualisiert sie.

**Type:** task

**Blocked by:** agenten-zugriff/26

**Status:** ready-for-agent

Plan: [workflows-als-skills](../../workflows/specs/workflows-als-skills.md) · S26, S33 · Vorlagen nach Q41, Q43, Q48 ([Entscheidungen](../specs/entscheidungen.md)) · ADR 0047

## Anlass

Grilling zu workflows/33 vom 23.12.2026 (Nutzer): Der Katalog der Vorlagen (`src/shared/interactions/templates/`) hat Vorlagen für Entscheidungen, Vergleiche, Grilling, Lernen und Suche, aber keine für Fortschritt. Gebaut in PR #297 vor workflows/33.

## Abnahmekriterien

- [ ] Die Vorlage steht im Katalog der App (`origin: 'app'`) mit Kennung, Fassung, Anwendungsfall und Stichwörtern; sie ist informativ (`mode: 'informational'`) und erhöht keinen Zähler offener Entscheidungen. Agenten finden sie über die Suche und instanziieren sie über die Operationen aus agenten-zugriff/26 (Q43).
  - Prüfung: standard · Unit-Test von Katalog, Suche und Instanziierung · manual
- [ ] Inhalt: Titel des Laufs, Schritte mit Nummer, Name und Zustandswort (*offen*, *läuft*, *wartet*, *fertig*, *fehlgeschlagen*, *übersprungen*, aus dem Katalog in Deutsch und Englisch wie in der Laufansicht der Workflows), der aktuelle Schritt hervorgehoben, am Ende das Ergebnis. Zustand immer als Wort, nie nur als Farbe.
  - Prüfung: standard · Komponententest der Seite je Zustand · manual
- [ ] Ein Agent aktualisiert die Seite über die Operation zum Aktualisieren, ohne sie neu anzulegen, und schließt sie mit dem Ergebnis; die Vorlage besteht dieselben Prüfungen wie andere Vorlagen (Q48).
  - Prüfung: standard · Test: anlegen, zwei Aktualisierungen, schließen · manual
- [ ] Die Seite sieht aus wie die vorhandenen Vorlagen (kein Clickdummy, S33); in der App geprüft.
  - Prüfung: review · `npm run live`: Bildschirmfoto der Seite in schmalem und breitem Fenster · manual

## Comments

25.12.2026 · Von 69 auf 82 umnummeriert: 69 ist in `main` an „Layout des Systemkontexts als Clickdummy“ vergeben. agenten-zugriff/26 ist in `main`, das Ticket ist baubar.
