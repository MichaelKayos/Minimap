# 52: HTTP-Gesicht als reine Funktion

**What to build:** Ein Modul `src/shared/agent-api/http-face.ts` bildet eine HTTP-Anfrage auf einen Aufruf des Katalogs und die Antwort des Tors auf Status und Rumpf ab, ohne Listener und ohne Token.

**Type:** task

**Blocked by:** 39, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 71, 97, 150, 198, 202, 229, 224

**Anforderungen:** A3, A4, A11, A26

Entwurf: [HTTP und Remote Control](../../architecture/research/einordnung/f-http.md), Teil 5.2 bis 5.4. ADR `0054`. Grenzwerte, Fristen, Schalter und die Kriterien je Betriebssystem (A26) stehen beim Listener (55): Dieses Modul öffnet keinen Socket. Zu Kriterium 6: Das Tor aus Pull Request #351 nimmt den Ordner des Aufrufs schon als eigenes Feld (`GateCall.folder` in `src/main/agent-api/gate.ts`) und antwortet ohne ihn für ein Token mit Lauf `outside-scope` (`src/main/agent-api/token-hold.ts`); MCP über HTTP liest dieselbe Kopfzeile (`FOLDER_HEADER` in `src/main/adapters/mcp-http/http-host.ts`). Gemessen in der dritten Prüfung (P2-5): `curl` sendet einen Pfad wie `C:\Users\Jörg\Projekt` aus einer Datei als UTF-8, Node liest die Bytes einzeln (`JÃ¶rg`), und ein Token mit Lauf bekommt `outside-scope`; `fetch` von Node sendet `ö` so, dass es ankommt, und weigert sich bei `Ł`. Es scheitert geschlossen. Wie die Kopfzeile kodiert wird, ist nicht entschieden; bis dahin gibt das Gesicht den Wert unverändert weiter, und Kriterium 6 hält mit einem Test fest, dass ein solcher Aufruf nie einen anderen Ordner erreicht. Entschieden mit E224: die Zahl in Kriterium 7; die Namen der neuen Gründe in Kriterium 2 legt dieses Ticket fest. Vorschlag des Entwurfs, vom Nutzer nicht eigens entschieden (ADR `0054`, „Offen“; dritte Prüfung, P2-4): dass der Grund für die abgelaufene Frist einen Status bekommt, den kein Werkzeug von selbst wiederholt; welche Klasse das ist, legt dieses Ticket fest. Stand je Befund der ersten und der zweiten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 18 und 19.

**Zweite Prüfung nicht bestanden (24. Dezember 2026):** Fünf neue Befunde der Stufe P1, und zwei der ersten Prüfung sind nur zum Teil behoben (erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md)). Die zweite Fassung des Entwurfs vom 25. Dezember 2026 (E195 bis E208) hat die dritte Prüfung nicht bestanden ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md)): kein P0; „HTTP auf Loopback“ ist ohne offenen P1, fünf P1 betreffen Geräte am Tor. Freigegeben am 25. Dezember 2026 (E229): HTTP auf Loopback ist nach der dritten Prüfung ohne offenen P1.

**Zweite Fassung (25. Dezember 2026):** Die Kriterien sind nach den Befunden N1 bis N16 der [zweiten Prüfung](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md) und nach E195 bis E208 überarbeitet; welcher Befund wo steht, nennt die Erhebung in Teil 19.

**Runde 21 (25. Dezember 2026):** Die Entscheidungen E219 bis E224 und E234 bis E236 sind eingearbeitet. Stand je Befund der dritten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5.

## Abnahmekriterien

- [ ] `POST /api/v1/call/<bereich>.<verb>` mit der Eingabe als JSON ergibt `{ operation, input, folder }`; `folder` ist der Wert der Kopfzeile `X-Minimap-Folder`, unverändert, und fehlt ohne sie (E198). `GET /api/v1/catalog` und `/catalog/<id>` fallen auf `catalog.list` und `catalog.describe`, ohne eigenen Handler.
  - Prüfung: standard · Unit-Test der Funktion je Pfad, mit und ohne Kopfzeile · manual
- [ ] Der Rumpf der Antwort ist dieselbe Hülle wie bei der CLI mit `--json`; der Status folgt der Klasse des Grundes (200, 400, 404, 409, 500, 503; die Klasse `access` hat zwei: 401 ohne gültiges Token, sonst 403). Jeder Grund, den Gesicht oder Listener selbst nennen (Frist abgelaufen, Rumpf zu groß, zu viele Aufrufe, Antwort zu groß), steht mit seiner Klasse in der geschlossenen Menge der Gründe der Agenten-API; ihre Namen legt dieses Ticket fest (E224). Der Grund für die abgelaufene Frist bekommt einen Status, den kein Werkzeug von selbst wiederholt, also keinen von 408, 429, 500, 502, 503 und 504: Er sagt nicht, dass nichts gewirkt hat. Einen Grund `connection-reset` gibt es nicht (E202).
  - Prüfung: standard · Test: gleiche Operation über CLI-Gesicht und HTTP-Gesicht, gleicher Rumpf; Regeltest: jeder Grund, den das Gesicht nennt, hat eine Klasse und damit einen Status; Test: Der Status des Grundes für die abgelaufene Frist ist keiner von 408, 429, 500, 502, 503 und 504 · manual
- [ ] Eine andere Hauptnummer im Pfad antwortet `api-version-mismatch`. `GET` gilt nur für die zwei Pfade des Katalogs; alles andere ist `POST`, und jede weitere Methode wird abgewiesen. Eine Abfragezeile wird abgewiesen: Weder Eingabe noch Token noch Ordner stehen je in der Adresse.
  - Prüfung: critical · Test je Fall · manual
- [ ] `POST` ohne `Content-Type: application/json` oder mit einem Rumpf, der kein JSON-Objekt ist, ergibt einen Grund der Klasse `input` (Status 400) und keinen Aufruf des Tors.
  - Prüfung: critical · Test je Fall; Zähler der Aufrufe des Tors bleibt 0 · manual
- [ ] Das Modul importiert nichts aus `src/main` und kennt keinen Aufrufer; den gibt ihm der Listener.
  - Prüfung: review · Grenzprüfung (die Qualitätsprüfung der Änderung) · manual
- [ ] Der Ordner kommt nur aus der Kopfzeile, nie aus Adresse oder Rumpf, und das Gesicht prüft ihn nicht: Das Tor bekommt ihn als Ordner des Aufrufs und entscheidet. Für einen Aufrufer mit Lauf (Token je Session eines Laufs, den Minimap führt) geht ein Aufruf mit der Kopfzeile in seinem Arbeitsordner durch; ohne Kopfzeile oder mit einem Ordner außerhalb antwortet das Tor `outside-scope`. Ein Aufrufer ohne Lauf braucht die Kopfzeile nicht.
  - Prüfung: critical · Test: Funktion und Tor mit einem Aufrufer mit Lauf, je mit Kopfzeile im Arbeitsordner, ohne Kopfzeile und mit fremdem Ordner; Test mit einem Aufrufer ohne Lauf und ohne Kopfzeile; Test mit einem Arbeitsordner mit Zeichen außerhalb von ASCII in der Kopfzeile, als UTF-8 und als Latin-1 gesendet: Der Aufruf erreicht diesen Ordner oder endet mit `outside-scope`, nie einen anderen Ordner · manual
- [ ] Eine Antwort über 4 MiB (`MCP_REPLY_MAX_BYTES`, dieselbe Grenze wie am MCP-Gesicht; Startwert nach A26, E224) ersetzt das Gesicht durch den Grund `reply-too-large`; es schneidet nie ab.
  - Prüfung: standard · Test knapp unter und knapp über der Grenze · manual

## Comments
