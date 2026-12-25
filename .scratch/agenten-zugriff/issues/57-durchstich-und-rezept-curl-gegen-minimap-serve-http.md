# 57: Durchstich und Rezept: `curl` gegen `minimap serve --http`

**What to build:** Eine Journey ruft über HTTP eine Operation und einen Strom gegen einen Kern ohne Fenster, und ein Rezept zeigt den Weg für Skripte.

**Type:** task

**Blocked by:** 56, 34, 35

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 13, 150, 170, 171, 196, 198, 208, 229, 223

**Anforderungen:** A3, A4, A26

Wie ein E2E heute ein Client-Token anlegt: `host.clientTokens` in `tests/e2e/support/client-tokens-driver.mjs`, über den Einstieg der E2E im Hauptprozess; ob derselbe Weg gegen `minimap serve` ohne Fenster trägt, klärt das Ticket. `curl` liest Kopfzeilen aus einer Datei (`-H @datei`); hier nicht ausgeführt. Stand je Befund der ersten und der zweiten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 18 und 19.

**Zweite Prüfung nicht bestanden (24. Dezember 2026):** Fünf neue Befunde der Stufe P1, und zwei der ersten Prüfung sind nur zum Teil behoben (erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md)). Die zweite Fassung des Entwurfs vom 25. Dezember 2026 (E195 bis E208) hat die dritte Prüfung nicht bestanden ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md)): kein P0; „HTTP auf Loopback“ ist ohne offenen P1, fünf P1 betreffen Geräte am Tor. Freigegeben am 25. Dezember 2026 (E229): HTTP auf Loopback ist nach der dritten Prüfung ohne offenen P1.

**Zweite Fassung (25. Dezember 2026):** Die Kriterien sind nach den Befunden N1 bis N16 der [zweiten Prüfung](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md) und nach E195 bis E208 überarbeitet; welcher Befund wo steht, nennt die Erhebung in Teil 19.

**Runde 21 (25. Dezember 2026):** Die Entscheidungen E219 bis E224 und E234 bis E236 sind eingearbeitet. Stand je Befund der dritten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5.

## Abnahmekriterien

- [ ] Die Journey startet `minimap serve --http --folder` gegen ein eigenes Profil, ruft `core.status` über `127.0.0.1` und über `localhost` und liest drei Rahmen eines Stroms. Ihr Client-Token legt die Vorbereitung des Tests an, nicht `minimap token create`: Der Befehl läuft nur an einem interaktiven Terminal (E13). Ein zweites `minimap serve --http` gegen den laufenden Kern ändert nichts und endet mit einem Exitcode ungleich 0 (E208).
  - Prüfung: standard · E2E unter Linux; nach `docs/howto/e2e-journey.md` · manual
- [ ] Ein Rezept unter `docs/howto/` zeigt Aufruf, Katalog und Strom mit `curl`, mit `127.0.0.1` in jedem Beispiel; `localhost` und `[::1]` erreichen denselben Endpunkt (E196). Das Token steht in keinem Beispiel in der Befehlszeile, auch nicht über eine Variable, die die Shell einsetzt: Dort lesen es andere Benutzer in der Prozessliste. Die Beispiele lesen die Kopfzeile aus einer Datei, die nur der Nutzer lesen kann. Das Rezept nennt `X-Minimap-Folder` für ein Token je Session (E198), die Grenze des Rumpfs (32 768 Bytes; größere Eingaben gehen über die CLI), dass `serve --http` HTTP nur für diesen Lauf einschaltet, bis der Kern endet oder der Besitzer es in einem Fenster ausschaltet (E223), die Frist eines Aufrufs, dass nur lesende Aufrufe ungeprüft wiederholt werden, die Wörter des Zustands aus `core.status` und die Regel bei belegtem Port: kein Token senden, bevor `minimap core status` über die lokale Tür `running` nennt. Es nennt auch die Grenze für einen Arbeitsordner mit Zeichen außerhalb von ASCII: Als UTF-8 gesendet, wie `curl` es aus einer Datei tut, kommt er verändert an, und ein Token mit Lauf bekommt `outside-scope` (dritte Prüfung, P2-5; 52, Hinweis).
  - Prüfung: standard · Dokument im Diff; Regeltest der Dokumente: Kein Beispiel des Rezepts nennt `Bearer` in einer Befehlszeile · manual
- [ ] `docs/architecture.md` und der Abschnitt „Ziel“ des Plans führen HTTP danach als Gesicht.
  - Prüfung: review · Zeilen im Diff · manual
- [ ] Unter Windows und macOS gilt wie unter Linux (A26): `minimap serve --http` startet ohne Fenster, antwortet über `127.0.0.1` und `[::1]`, endet auf `minimap stop` und auf das Beenden durch das System und hält danach weder den Port noch das Profil.
  - Prüfung: standard · Die Journey läuft nächtlich und mit dem Etikett `alle-systeme` unter Windows und macOS (ADR `0023`); dazu ein `*.platform.test.ts`, der den Prozess beendet und den Port prüft · manual

## Comments
