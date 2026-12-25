# 56: Ströme über HTTP als zeilenweises JSON

**What to build:** Ein Skript abonniert einen Strom des Katalogs über `POST /api/v1/stream/<bereich>.<verb>` und bekommt je Zeile einen Rahmen.

**Type:** task

**Blocked by:** 55, 38

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 150, 171, 197, 202, 229, 224

**Anforderungen:** A5, A11, A26

Form und Gründe: ADR `0054`. Lebenszeichen wie der Server von Remote Control heute (`src/main/adapters/remote-control/stream.ts`). Der heutige Strom zum Handy lässt eine Zeile aus, wenn der Leser nicht nachkommt (dieselbe Datei, `writableNeedDrain`); das geht nur, weil er allein „geändert“ meldet. Ein Strom mit Daten braucht Kriterium 6. Entschieden mit E224: die Zahl in Kriterium 6. Vorschlag des Entwurfs, vom Nutzer nicht eigens entschieden (ADR `0054`, „Offen“): die 10 s in Kriterium 7 und dass das Ende des Kerns wie ein Stoppen des Endpunkts zählt (Kriterium 3). Stand je Befund der ersten und der zweiten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 18 und 19.

**Zweite Prüfung nicht bestanden (24. Dezember 2026):** Fünf neue Befunde der Stufe P1, und zwei der ersten Prüfung sind nur zum Teil behoben (erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md)). Die zweite Fassung des Entwurfs vom 25. Dezember 2026 (E195 bis E208) hat die dritte Prüfung nicht bestanden ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md)): kein P0; „HTTP auf Loopback“ ist ohne offenen P1, fünf P1 betreffen Geräte am Tor. Freigegeben am 25. Dezember 2026 (E229): HTTP auf Loopback ist nach der dritten Prüfung ohne offenen P1.

**Zweite Fassung (25. Dezember 2026):** Die Kriterien sind nach den Befunden N1 bis N16 der [zweiten Prüfung](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md) und nach E195 bis E208 überarbeitet; welcher Befund wo steht, nennt die Erhebung in Teil 19.

**Runde 21 (25. Dezember 2026):** Die Entscheidungen E219 bis E224 und E234 bis E236 sind eingearbeitet. Stand je Befund der dritten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5.

Zu Kriterium 6: E224 fasst die Zahl im Plan als „1 MiB je Rahmen eines Stroms“. Der Entwurf, auf dessen Vorschlag E224 antwortet, und dieses Kriterium begrenzen die ungesendeten Zeilen je Strom; eine Grenze je Rahmen nennt dieses Ticket nicht (ADR `0054`, „Offen“).

## Abnahmekriterien

- [ ] Die Antwort ist `application/x-ndjson`: zuerst die Momentaufnahme, dann die Änderungen, mit denselben Rahmen wie die CLI mit `--json`; `since` in der Eingabe gibt ab einer Folgenummer wieder.
  - Prüfung: standard · Test: gleicher Strom über CLI und HTTP, gleiche Zeilen · manual
- [ ] Alle 5 s kommt ein Rahmen als Lebenszeichen, damit der Aufrufer eine tote Verbindung erkennt. Der Leerlauf von 15 s gilt für eine Verbindung mit offenem Strom nicht, und ein Strom hat keine Frist (E197).
  - Prüfung: standard · Test mit gestellter Uhr: Ein Strom ohne Änderung bleibt 60 s offen · manual
- [ ] Das Tor beendet den Strom mit einem geschlossenen Grund als letzter Zeile, und danach kommt kein Element mehr an: `access-revoked`, wenn Erteilung oder Token enden; `server-disabled` nach Stoppen des Endpunkts, nach Ausschalten des Schalters und beim geordneten Ende des Kerns (E202). „Token erneuern“ beendet keinen Strom von `/api/v1`.
  - Prüfung: critical · Test je Auslöser: letzte Zeile und Ende der Verbindung; Test: „Token erneuern“ bei offenem Strom, der nächste Rahmen kommt an · manual
- [ ] Ein Strom zählt zu den höchstens 64 offenen Aufrufen von `/api/v1` und zu den höchstens 16 seines Aufrufers aus 55; der nächste wird mit einem geschlossenen Grund abgewiesen.
  - Prüfung: standard · Test mit 16 offenen Strömen eines Aufrufers und einem weiteren; Test mit 64 offenen Strömen von vier Aufrufern und einem fünften Aufrufer · manual
- [ ] Trennt der Aufrufer die Verbindung, hält der Kern keinen Abonnenten mehr.
  - Prüfung: standard · Test: Zahl der Abonnenten ist nach dem Trennen 0 · manual
- [ ] Liest der Aufrufer langsamer, als der Strom schreibt, hält der Kern je Strom höchstens 1 MiB ungesendeter Zeilen (Startwert, A26, E224). Darüber verwirft er die wartenden Änderungen und sendet an ihrer Stelle `missed` und eine neue Momentaufnahme, wie 38 es für einen Abonnenten festlegt, der zu weit zurückliegt. Keine Änderung fehlt ohne Zeichen.
  - Prüfung: standard · Test mit einem Leser, der nicht liest: Der Puffer bleibt unter der Grenze; nach dem Weiterlesen kommen `missed` und eine Momentaufnahme · manual
- [ ] Unter Windows, macOS und Linux gilt gleich (A26): Ein Strom ohne Änderung bleibt länger als 15 s offen, und beendet der Aufrufer seinen Prozess oder setzt er die Verbindung zurück, hält der Kern binnen 10 s keinen Abonnenten mehr.
  - Prüfung: standard · Test je System (`*.platform.test.ts`) mit einem Kindprozess als Leser, der hart beendet wird · manual

## Comments
