# 51: Entwurf: HTTP als Gesicht und Remote Control auf dem Katalog

**What to build:** Der Nutzer entscheidet über den Entwurf des HTTP-Gesichts: HTTP auf Loopback für Skripte und Remote Control, das die Operationen des Katalogs durch das Tor ruft, mit einer festen Liste je Gerät.

**Type:** grilling

**Status:** resolved

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 11 · Entscheidungen 71, 91, 95, 148, 149, 150, 167, 168, 169, 170, 171, 187, 188, 195, 196, 197, 198, 199, 200, 201, 202, 203, 205, 206, 207, 208, 219, 220, 221, 222, 223, 224, 229, 230, 234, 235, 236

**Anforderungen:** A3, A11

Ist-Stand: `src/main/adapters/remote-control/` (HTTPS im privaten Netz, Port 47831); kein Aufruf geht heute durch das Tor. `docs/remote-control.md` beschreibt das heutige Verhalten. Erster [Bericht](../../architecture/research/einordnung/j-pruefung-http-remote-control.md): kein P0, sieben P1, sechs P2. Zweiter [Bericht](../../architecture/research/einordnung/l-zweite-pruefung-http-remote-control.md): kein P0, fünf neue P1, elf P2; der Entwurf ist danach am 25. Dezember 2026 überarbeitet. Stand je Befund der ersten und der zweiten Prüfung: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 18 und 19.

Dritter [Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md): kein P0, fünf P1, alle zu Geräten am Tor. Der Nutzer hat am 25. Dezember 2026 entschieden (E219 bis E224, E234 bis E236): Das Gate ist geteilt (E229), agenten-zugriff/52, 55 bis 59 und 63 sind freigegeben, 49, 53 und 60 bis 62 bleiben gesperrt, bis eine schmale Nachprüfung gegen B1 bis B5 besteht (E230). Stand je Befund: [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 19.5.

## Abnahmekriterien

- [x] Der Plan nennt Adresse, Anmeldung und Form der Aufrufe und Ströme über HTTP auf Loopback, das Verhältnis zum bestehenden MCP über HTTP (Port 47615 auf `127.0.0.1` und `::1`, E196), den Ordner des Aufrufs (E198), die Dauer eines Aufrufs (E197), den Schalter mit seinen Zuständen und was `minimap serve --http` tut (E150, E170, E171, E202, E208).
  - Prüfung: review · Abschnitt im Plan mit Entscheidungsnummern · manual
  - Beleg: manuell · Plan, Abschnitt zu HTTP und Remote Control (E149, E150, E170, E195 bis E198, E202, E208, E223, E224); [Erhebung](../../architecture/research/einordnung/f-http.md), Teile 1 bis 12
- [x] Der Plan nennt die feste Liste je Gerät in drei Teilen (mit Kopplung, mit „Zusatzrechte“, mit „Sessions starten“) nach E148, E168 und E200, woher ein Gerät seine Umgebung nimmt (E199) und was für Fenster und Gerät in derselben Session gilt (E201); ADR `0054` nennt je Kennung das Recht, die Erhebung die heutige Adresse der Handyseite.
  - Prüfung: review · Zeile `device` und A24 im Plan; ADR `0054`, „Geräte im LAN“; Tabelle in der [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 13 · manual
  - Beleg: manuell · Plan, Zeile `device` und A24 (E148, E167, E168, E199 bis E201, E219 bis E222, E234 bis E236); ADR `0054`, „Geräte im LAN“; Tabelle in der [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 13
- [x] ADR `0054` löst in `0024-ein-vertrag-ueber-jede-verbindung-kein-daemon` die Sätze „kein TCP im ausgelieferten Build“ und „Fernzugriff ist kein Ziel“ ab und nennt die Regeln gegen Browser, `serve --http`, Schalter und Zustände, die Grenzwerte und was für ein Gerät im LAN gilt.
  - Prüfung: review · ADR mit Status „Vorgeschlagen“; Regeltest der ADR-Nummern · manual
  - Beleg: manuell · ADR `0054` mit Status „Vorgeschlagen“; der Regeltest der ADR-Nummern läuft
- [x] Das Bedrohungsmodell nennt mindestens: Prüfung von `Host` und `Origin`, beide Loopback-Adressen (E196), kein Zugriff ohne Kopplung außerhalb von Loopback, Ablauf und Widerruf von Gerätetokens, den Abgleich des Gerätebestands mit seiner Grenze (E169, E207), die Grenze des Schutzes für das Zertifikat und die benannte Folge eines Auftrags in eine Terminal-Session (E167).
  - Prüfung: review · ADR `0054`; [Erhebung](../../architecture/research/einordnung/f-http.md), Teil 7, 14 und 15 · manual
  - Beleg: manuell · ADR `0054`; [Erhebung](../../architecture/research/einordnung/f-http.md), Teile 7, 14 und 15
- [x] Der Entwurf ist unabhängig geprüft: drei volle Prüfungen mit `review-quality-attributes plan`, danach nach E230 eine schmale Nachprüfung gegen die offenen P1. Sie besteht, und die Folgetickets tragen danach einen Status ohne offene Frage.
  - Prüfung: review · Berichte unter `.scratch/architecture/research/einordnung/`; Status der Folgetickets · manual
  - Beleg: manuell · Drei volle Prüfungen bestand der Entwurf nicht ([dritter Bericht](../../architecture/research/einordnung/n-dritte-pruefung-http-remote-control.md): kein P0, fünf P1 zu Geräten am Tor). Die schmale Nachprüfung nach E230 ist bestanden ([Bericht](../../architecture/research/einordnung/q-nachpruefung-http-remote-control.md)); alle zwölf Folgetickets stehen auf `ready-for-agent`

## Comments

- 2026-12-25: Entschieden vom Nutzer am 24. und 25. Dezember 2026 (E148 bis E150, E167 bis E171, E195 bis E208, E219 bis E224, E229, E230 und E234 bis E236); nach der bestandenen Nachprüfung geschlossen nach E112. ADR `0054` bleibt „Vorgeschlagen“, bis der Nutzer es annimmt.
