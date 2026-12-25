# 63: Zertifikat von Remote Control: Ein fremder Wechsel fällt auf

**What to build:** Remote Control startet nicht still mit einem Zertifikat, das der Besitzer nicht kennt.

**Type:** task

**Blocked by:** 59

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 84, 149, 169, 188, 229

**Anforderungen:** A11, A23, A26, A28

Zertifikat und Schlüssel bleiben unter `~/.minimap-remote/`; wer dort schreiben kann, kann heute den Schlüssel des Servers bestimmen (`src/main/adapters/remote-control/identity.ts`, Funktion `identity`). Grenze des Schutzes (ADR `0054`, „Folgen“): Das Ticket erkennt einen Tausch, nicht das Lesen von `local.pem`; wer den Schlüssel liest, braucht keinen Tausch. Fingerabdruck und Zertifikat liegen im selben Konto; ein Prozess dort kann beide ändern (E84). Zu Kriterium 5: Der Ordner hängt am Konto, nicht am Profil (`join(homedir(), '.minimap-remote')` in `src/main/adapters/remote-control/index.ts`). Zu Kriterium 6: Welche Zugriffsliste der Ordner unter Windows trägt, ist nicht gemessen. Entschieden mit E188; Abwägung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 15.

**Baut auf:** Pull Request #358 (Remote Control), seit dem 24. Dezember in `main`

**Zweite Prüfung nicht bestanden (24. Dezember 2026):** Fünf neue Befunde der Stufe P1, und zwei der ersten Prüfung sind nur zum Teil behoben (erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md)). Die zweite Fassung des Entwurfs vom 25. Dezember 2026 (E195 bis E208) hat die dritte Prüfung nicht bestanden ([Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md)): kein P0; „HTTP auf Loopback“ ist ohne offenen P1, fünf P1 betreffen Geräte am Tor. Freigegeben am 25. Dezember 2026 (E229): HTTP auf Loopback ist nach der dritten Prüfung ohne offenen P1.

**Zweite Fassung (25. Dezember 2026):** Die Kriterien sind nach den Befunden N1 bis N16 der [zweiten Prüfung](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md) und nach E195 bis E208 überarbeitet; welcher Befund wo steht, nennt die Erhebung in Teil 19.

**Runde 21 (25. Dezember 2026):** Die Entscheidungen E219 bis E224 und E234 bis E236 sind eingearbeitet. Stand je Befund der dritten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5.

## Abnahmekriterien

- [ ] Der Fingerabdruck des Zertifikats, mit dem Remote Control zuletzt lief, steht im Profil beim Bestand der Geräte.
  - Prüfung: standard · Test: Wert nach dem ersten Start · manual
- [ ] Weicht der Fingerabdruck beim Einschalten ab (ein hinterlegtes `cert.pem`, eine ersetzte `local.pem`), startet der Server nicht: Das Fenster nennt den Zustand als Wort, und erst die Bestätigung des Besitzers übernimmt das neue Zertifikat. Die Bestätigung steht im Journal der Erteilungen.
  - Prüfung: critical · Test mit einem ausgetauschten Zertifikat, mit und ohne Bestätigung · manual
- [ ] Erzeugt Minimap selbst ein neues Zertifikat (abgelaufen, neue Adresse), braucht es keine Bestätigung; das Journal nennt den Wechsel.
  - Prüfung: standard · Test mit abgelaufenem Zertifikat · manual
- [ ] Fehlt der gespeicherte Fingerabdruck oder ist er unlesbar, während der Bestand Geräte nennt, gilt der strengste Wert (A28): Der Server startet nicht, bis der Besitzer bestätigt. Nur ohne Fingerabdruck und ohne Geräte ist es ein erster Start.
  - Prüfung: critical · Test je Fall: kein Fingerabdruck und kein Gerät; kein Fingerabdruck und ein Gerät; unlesbarer Fingerabdruck · manual
- [ ] Zwei Profile eines Kontos teilen `~/.minimap-remote/local.pem`. Erneuert Minimap das Zertifikat aus einem Profil, sieht das andere beim nächsten Einschalten einen Wechsel, den es nicht selbst erneuert hat, und fragt nach wie in Kriterium 2. Kein Profil übernimmt ein Zertifikat still; `docs/remote-control.md` nennt den Fall.
  - Prüfung: standard · Test mit zwei Profilen und einem gemeinsamen Ordner: erneuern in einem, einschalten im anderen · manual
- [ ] Schlüssel und Zertifikat kann nur das Konto des Nutzers lesen (A26): unter macOS und Linux mit `0600` im Ordner `0700`, wie heute; unter Windows, wo diese Rechte nichts bewirken, über die Zugriffsliste von Ordner und Datei, ohne Eintrag für „Jeder“ oder „Benutzer“. Für den Fingerabdruck im Profil gilt Kriterium 8 aus 59.
  - Prüfung: standard · Test je System (`*.platform.test.ts`); unter Windows liest der Test die Zugriffsliste · manual

## Comments
