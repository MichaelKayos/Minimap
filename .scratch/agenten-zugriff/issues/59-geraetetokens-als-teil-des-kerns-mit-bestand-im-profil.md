# 59: Gerätetokens als Teil des Kerns, mit Bestand im Profil

**What to build:** Die Gerätetokens von Remote Control werden ein Teil des Kerns wie die Client-Tokens: nur als Hash, mit Zeit der Kopplung, Ablauf und Rechten je Gerät, abgelegt im Profil und gegen das Journal abgeglichen.

**Type:** task

**Blocked by:** 45, app-rahmen/119, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 132, 136, 148, 149, 169, 207, 208, 187, 229

**Anforderungen:** A11, A23, A26, A28

Abgleich, Frist und Umzug gegen den Code von heute und von #358: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 14. Zertifikat und Schlüssel bleiben unter `~/.minimap-remote/` (Teil 15). Ein Gerät ist an keinen Ordner gebunden (E148). Grenze des Abgleichs: Journal und Bestand liegen im selben Profil; er macht einen einzelnen fremden Eintrag unwirksam und sichtbar und schützt nicht vor einem Prozess im Konto, der beide fälscht (E84, E207; ADR `0054`, „Folgen“). Zu Kriterium 8: Der Code von heute schreibt mit `mode: 0o600` (`src/main/adapters/remote-control/identity.ts`), was unter Windows nichts bewirkt; welche Zugriffsliste ein Profilordner dort trägt, ist nicht gemessen. Aus E149 abgeleitet, vom Nutzer nicht eigens entschieden: die Verwaltung ohne laufenden Server (Kriterium 7). „Ein Recht ohne Zeile gilt als aus“ (Kriterium 3) hat der Nutzer mit E208 entschieden, das neue Koppeln nach dem Umzug (Kriterium 5) mit E187. Stand je Befund der ersten und der zweiten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 18 und 19.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`

**Zweite Prüfung nicht bestanden (24. Dezember 2026):** Fünf neue Befunde der Stufe P1, und zwei der ersten Prüfung sind nur zum Teil behoben (erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md)). Die zweite Fassung des Entwurfs vom 25. Dezember 2026 (E195 bis E208) hat die dritte Prüfung nicht bestanden ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md)): kein P0; „HTTP auf Loopback“ ist ohne offenen P1, fünf P1 betreffen Geräte am Tor. Freigegeben am 25. Dezember 2026 (E229): HTTP auf Loopback ist nach der dritten Prüfung ohne offenen P1.

**Zweite Fassung (25. Dezember 2026):** Die Kriterien sind nach den Befunden N1 bis N16 der [zweiten Prüfung](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md) und nach E195 bis E208 überarbeitet; welcher Befund wo steht, nennt die Erhebung in Teil 19.

**Runde 21 (25. Dezember 2026):** Die Entscheidungen E219 bis E224 und E234 bis E236 sind eingearbeitet. Stand je Befund der dritten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5.

## Abnahmekriterien

- [ ] Der Bestand der Geräte liegt im Profil als Register, das Rechte trägt. Je Gerät stehen Kennung, Hash, Zeit der Kopplung, Ablauf und die zwei Rechte („Zusatzrechte“, „Sessions starten“); ändern kann sie nur `owner`.
  - Prüfung: critical · Test je Art von Aufrufer · manual
- [ ] Koppeln, Widerrufen und jede Änderung eines Rechts schreiben eine Zeile ins Journal der Erteilungen, mit Kennung und Hash des Geräts, nie mit dem Token.
  - Prüfung: standard · Test: Einträge im Journal; Test sucht das Token · manual
- [ ] Beim Start und bei jedem Einschalten von Remote Control gleicht der Kern den Bestand mit dem Journal ab (E169, E207). Es gilt der Stand, der sich je Gerät aus der Folge der Zeilen ergibt: Ein Eintrag ohne Zeile seiner Kopplung gilt nicht, auch wenn nur sein Hash abweicht; ein Recht ohne Zeile seiner Erteilung gilt als aus (E208). Widerruf und Entzug gewinnen immer über eine ältere Zeile: Ein Gerät, dessen letzte Zeile ein Widerruf ist, und ein Recht, dessen letzte Zeile ein Entzug ist, gelten nicht, auch wenn der Bestand sie wieder nennt. Der Abgleich liest auch die gedrehten Dateien des Journals. Das Fenster nennt solche Einträge als Wort.
  - Prüfung: critical · Test mit einem fremden Eintrag, mit geändertem Hash und mit einem von Hand gesetzten Recht; Test: ein widerrufenes Gerät, von Hand wieder eingetragen, gilt nicht, und sein altes Token ergibt keinen Aufrufer; Test: ein entzogenes Recht, von Hand wieder gesetzt, gilt als aus; Test: Eine Kopplung gilt weiter, nachdem das Journal gedreht wurde · manual
- [ ] Die Frist eines Tokens ist beim Lesen auf 90 Tage ab der Zeit der Kopplung aus dem Journal begrenzt; ein späterer Ablauf in der Datei wird gekürzt, nicht übernommen (E169).
  - Prüfung: critical · Test mit einem verlängerten Ablauf · manual
- [ ] Umzug: Die Datei unter `~/.minimap-remote/` wird einmal gelesen. Für ihre Einträge gibt es keine Kopplung im Journal, also gilt keiner (E169): Jedes Gerät koppelt einmal neu, und das Fenster sagt das als Wort. Die alte Datei wird im Profil gesichert und am alten Ort gelöscht (A28); ein älterer Build findet dort keinen Bestand mehr.
  - Prüfung: critical · Test mit Daten beider alter Formen; Test: alte Datei weg, Sicherung im Profil · manual
- [ ] Ist die Ablage unlesbar, gilt kein Gerät als gekoppelt.
  - Prüfung: critical · Test mit beschädigter Datei · manual
- [ ] Geräte auflisten, entfernen und ihre Rechte ändern geht auch, während Remote Control aus ist. Ein Widerruf oder Entzug gilt für den nächsten Aufruf und beendet offene Ströme des Geräts sofort.
  - Prüfung: standard · Test bei ausgeschaltetem Server; Test: Strom endet beim Entzug · manual
- [ ] Den Bestand kann nur das Konto des Nutzers lesen und schreiben (A26): unter macOS und Linux mit den Rechten `0600` im Ordner `0700`; unter Windows, wo diese Rechte nichts bewirken, über die Zugriffsliste, die die Datei vom Profilordner erbt, ohne Eintrag für „Jeder“ oder „Benutzer“.
  - Prüfung: standard · Test je System (`*.platform.test.ts`): Rechte der Datei nach dem Anlegen; unter Windows liest der Test die Zugriffsliste · manual

## Comments
