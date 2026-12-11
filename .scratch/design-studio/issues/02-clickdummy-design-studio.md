# 02: Clickdummy Design Studio im App-Styling

**What to build:** Den Clickdummy aus v0.4 als `prototype/design-studio/clickdummy.html` im echten App-Styling neu bauen, nach Q1–Q22, mit den Szenarien C01–C11.

**Type:** prototype

**Blocked by:** 01, 25 (Runde 2)

**Status:** resolved

Bezug: [Spec](../spec.md), [Konzept](../specs/design-studio.md)

## Abnahmekriterien

- [x] Eine Datei mit README, Styling aus `src/renderer/src/styles/` und den Komponenten kopiert; die rechte Seitenleiste aus PR 20 kopiert, ihr Terminal simuliert.
- [x] Reiter „Studio“ in der linken Seitenleiste mit Prototypen, „nicht eingerichtet“ und Plus (Q17).
- [x] Browser-Ansicht mit Tableiste, Navigation, Viewport, Modusleiste und Spalte „Rückmeldungen (n)“ / „Aufträge (n)“ (Q2, Q11); unter etwa 1100 px als Schublade.
- [x] Rechte Seitenleiste folgt dem aktiven Tab; eine als Feld offene Session zeigt „Im Feld öffnen“ (Q9).
- [x] C01–C10 nach Q22 angepasst und C11 (Ergebnis aus der Auftragsdatei, „Zur Prüfung“) über Hash-Links und das Prototyp-Panel erreichbar.
- [x] Zustellung zeigt Verweis-Prompt im Terminal, „Wartet“, „Zurückhalten“ und „Fortsetzen und senden“ (Q10).
- [x] Prototyp-Panel protokolliert, was nach `.minimap/studio/` geschrieben würde (Q14).
- [x] Stress-Datensatz mit 40 Rückmeldungen und 8 Tabs (Q13).
- [x] Keine Erklärtexte im App-Bereich; Status immer als Wort.
- [x] Bei 1280, 1030 und 700 px Breite geprüft; Entscheidungen aus den Runden stehen in der Spec.
- [x] Runde 2: rechte Seitenleiste mit nativem Agenten-Chat nach PR 20 (N1), Auftrag als Nachricht mit Chips (N2), Ergebnis an der Rückmeldung (N3, N4), Warteschlange (N5), Layout und Farben nach N6/N7; Terminal-Session als zweite Variante.

## Comments

- 2026-12-11, Runde 1: [Clickdummy](../prototype/design-studio/clickdummy.html), [README](../prototype/design-studio/README.md). 25 automatische Klickprüfungen (Playwright, Edge, 1280 × 900) grün; Screenshots bei 1280/1030/700 px. Abweichungen vom Konzept zur Abnahme: neue Tabs starten mit „An Fläche anpassen“ statt „Desktop“ (bei 1440 px Desktop bliebe neben beiden Seitenleisten nur rund 28 %); die Spalte wird unter etwa 700 px Breite der Ansicht zur Schublade; Marker am selben Ziel werden zu „01 +n“ zusammengefasst. Statuswörter der Session nach Glossar (*frei*, *läuft*), Q10 und Ticket 17 entsprechend korrigiert. Kriterien noch nicht abgehakt: Abnahme durch den Nutzer steht aus.
- 2026-12-11, Runde 2 (N1–N15): Agenten-Chat in der rechten Seitenleiste, Auftrag als Nachricht mit Chips, Ergebnis an der Rückmeldung, Warteschlange, Terminal-Session als Rückfall mit Vorschau in der Spalte, Fähigkeiten (Nur lesen, ohne Fortsetzen, ohne MCP), Szenarien C12–C15. 42 automatische Klickprüfungen (Playwright, Edge, 1280 und 1030 px) grün; Screenshots bei 1280/1030/700 px. Bei 700 px liegt die rechte Leiste über der Seite. Kriterien noch nicht abgehakt: Abnahme durch den Nutzer steht aus.
- 2026-12-11: Runde 2 vom Nutzer abgenommen, Ticket geschlossen. „Unter etwa 1100 px als Schublade“ ist durch N6 ersetzt: unterhalb der Breite für Seite, Spalte und Chat teilen sich Chat und Rückmeldungen die rechte Leiste als Reiter.
