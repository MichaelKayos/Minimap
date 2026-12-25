# 62: Protokoll der Handlungen eines Geräts

**What to build:** Der Kern hält fest, was ein gekoppeltes Gerät mit Wirkung getan hat, und das Fenster zeigt es je Gerät.

**Type:** task

**Blocked by:** 49, 45, 60, 61

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 84, 149, 167, 203, 208, 188, 229, 230, 234

**Anforderungen:** A11, A23, A28

Entschieden mit E188; Abwägung in der [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 16: eigenes Protokoll, nur Handlungen mit Wirkung. Heute hält nichts fest, was ein Gerät getan hat. Das Ticket hängt an 60 und 61, weil Kriterium 1 deren Operationen prüft. Vorschlag des Entwurfs, vom Nutzer nicht eigens entschieden: wo „zuletzt gesehen“ liegt und wie oft es gespeichert wird (Kriterium 4), und die eine Zeile je Minute in Kriterium 2.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`

**Zweite Prüfung nicht bestanden (24. Dezember 2026):** Fünf neue Befunde der Stufe P1, und zwei der ersten Prüfung sind nur zum Teil behoben (erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md)). Die zweite Fassung des Entwurfs vom 25. Dezember 2026 (E195 bis E208) hat die dritte Prüfung nicht bestanden ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md)): kein P0; „HTTP auf Loopback“ ist ohne offenen P1, fünf P1 betreffen Geräte am Tor. Gebaut wird erst, wenn der Nutzer das Gate für dieses Ticket freigibt.

**Zweite Fassung (25. Dezember 2026):** Die Kriterien sind nach den Befunden N1 bis N16 der [zweiten Prüfung](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md) und nach E195 bis E208 überarbeitet; welcher Befund wo steht, nennt die Erhebung in Teil 19.

**Runde 21 (25. Dezember 2026):** Die Entscheidungen E219 bis E224 und E234 bis E236 sind eingearbeitet. Stand je Befund der dritten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5. Das Ticket bleibt gesperrt (E229), bis die schmale Nachprüfung gegen B1 bis B5 besteht (E230).

**Schmale Nachprüfung (25. Dezember 2026):** bestanden, kein P0, kein P1; ihre Hinweise der Stufe P2 stehen in den Kriterien ([Bericht](../../architecture/research/einordnung/q-nachpruefung-http-remote-control.md); Stand je Hinweis: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.7).

## Abnahmekriterien

- [ ] Jeder Aufruf eines Geräts mit Wirkung (`sessions.send`, `steer`, `interrupt`, `answer`, `start`, `remote.input`) schreibt eine Zeile: Zeit, Kennung des Geräts, Operation, Session und das Ergebnis als Wort. Nie stehen Text, Taste oder Token darin. Lesende Aufrufe schreiben nichts.
  - Prüfung: critical · Test je Operation; Test sucht Auftragstext und Token im Protokoll · manual
- [ ] Ein schreibender Aufruf, den das Tor mangels Recht abweist, steht ebenfalls darin; ein abgewiesener lesender Aufruf schreibt nichts (Kriterium 1). Weist es wegen der Grenze je Gerät und Minute ab (E208), schreibt es je Gerät höchstens eine Zeile je Minute. Verfällt ein vorgemerkter Auftrag, weil das Gerät entfernt wurde oder das Recht verlor (E234; 61, Kriterium 6), schreibt das eine Zeile mit diesem Ergebnis als Wort.
  - Prüfung: standard · Test: Aufruf ohne „Zusatzrechte“; Test: 100 Aufträge über der Grenze ergeben eine Zeile; Test: Gerät entfernen, während sein Auftrag vorgemerkt ist: eine Zeile mit dem Ergebnis, ohne den Text des Auftrags; Test: Ein abgewiesener lesender Aufruf schreibt keine Zeile · manual
- [ ] Das Protokoll liegt im Profil neben dem Journal der Erteilungen, wird nur angehängt, hat eine Grenze für seine Größe und wandert nur vorwärts (A28).
  - Prüfung: standard · Test: Drehen der Datei bei der Grenze, alte Datei bleibt · manual
- [ ] Das Fenster zeigt je Gerät „zuletzt gesehen“ und wann es zuletzt etwas getan hat. „Zuletzt gesehen“ setzt jeder Aufruf mit gültigem Gerätetoken, auch ein lesender und ein offener Strom: nur der Zeitpunkt, keine Zeile im Protokoll (E203). Er liegt im Profil neben dem Protokoll, nicht im Bestand, der Rechte trägt, und wird je Gerät höchstens einmal je Minute gespeichert. Das Lesen des Protokolls ist eine Operation mit dem Merkmal „nur der Mensch“. Texte nur aus dem Katalog `src/shared/i18n/`.
  - Prüfung: standard · Komponententest; Test je Art von Aufrufer; Test: Ein Gerät, das nur liest, ändert „zuletzt gesehen“ und schreibt keine Zeile · manual

## Comments
