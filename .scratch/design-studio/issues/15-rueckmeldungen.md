---
stage: verify
---

# 15: Rückmeldungen speichern, listen und filtern

**What to build:** Rückmeldungen als Dateien `.minimap/studio/notes/an-<id>.md` mit Revision, die Spalte „Rückmeldungen (n)“ mit Filtern und Konfliktbehandlung (Q11, Q14, S2, S5, S7).

**Type:** task

**Blocked by:** 07, 13, 14

**Status:** ready-for-agent

Bezug: [Spec](../spec.md) (S2, S5, S7, S8), [Konzept](../specs/design-studio.md), [Spike 07](../research/spikes/07-ablage-studio.md) §1–§4 und §7; Beispieldateien `fixtures/design-studio/` (`studio/notes/`, `newer/`, `broken/`, `edge/`, `cases.json`); Clickdummy C10.

## Abnahmekriterien

- [x] Anlegen, bearbeiten, löschen; Kommentar 1–2.000 Zeichen; Felder wie die Beispieldateien (`schema_version`, `id`, `prototype`, `created_at`, `revision`, `route`, `viewport`, `review`, `targets` 1–8 oder `area`), gelesen mit Valibot; alle Fälle aus `cases.json` für Rückmeldungen lesen sich wie erwartet (Test).
- [x] ID `an-` aus Zeit und Zufall, einmal mit dem Entwurf erzeugt; Anlegen mit `createExclusive`, ein zweiter Klick bekommt `exists`, es entsteht eine Datei (Test).
- [ ] Anzeigenummer je Prototyp aus `created_at`, bei Gleichstand ID, abgeleitet und nie gespeichert; Marker auf der Seite tragen dieselbe Nummer, Aufträge und Marker verweisen auf die ID.
- [x] Spalte mit Filter Seite/Prototyp, Offen/Erledigt, Suche und Auswahl für den Auftrag.
- [x] Speichern schreibt nur im Hauptprozess über `update` mit `expect: { version }` (SHA-256 des gelesenen Inhalts), nicht über die Revision; ein fremder Stand wird nie überschrieben, auch wenn die Revision gleich blieb (Test: Editor ändert den Text ohne Revision → `changed`). Zwei Fenster mit demselben Stand: genau eines speichert (Test).
- [x] Bei `changed` erscheint über dem Entwurf „Inzwischen geändert · r{n}“ mit dem aktuellen Text, „Aktuellen Stand laden“ und „Als neue Rückmeldung speichern“ (C10); fehlt die Datei, „Inzwischen gelöscht“ mit „Wiederherstellen“ (gleiche ID, `expect: 'absent'`) und „Als neue Rückmeldung speichern“.
- [x] Der Entwurf bleibt bei jeder Ablehnung (`changed`, `exists`, `locked`, `failed`, `newer-version`) im Editor und in den App-Daten.
- [ ] Hält ein anderes Programm die Datei, steht „Gesperrt“ als Wort (`locked`).
- [x] Löschen nur gegen den gelesenen Stand (`remove` mit `expect: { version }`); sonst `changed`, die Datei bleibt (Test).
- [x] Ändern bearbeitet das YAML-Dokument: fremde Schlüssel und YAML-Kommentare bleiben, die Revision steigt um 1; das Ergebnis wird vor dem Schreiben validiert, eine ungültige Datei wird nie geschrieben (Test).
- [x] Rückmeldung mit neuerer `schema_version` nur lesen, mit „Mit neuerer Version gespeichert“; jeder Schreibweg lehnt mit `newer-version` ab, geprüft am Text beim Schreiben, Datei byte-gleich (Test).
- [x] Eine Datei mit dem Markenpaar `<<<<<<<`/`>>>>>>>` erscheint als „Konflikt in der Datei“ mit „Im Editor öffnen“; eine Zeile `=======` allein ist kein Konflikt (`fixtures/design-studio/edge/`); eine fehlerhafte Datei verhindert die übrigen nicht.
- [x] Liest das Studio nach einem eigenen Speichern eine kleinere Revision, zeigt die Zeile „Von außen geändert“ und „Meine Fassung wiederherstellen“ (schreibt sie als neue Revision gegen den aktuellen Stand).
- [x] Wächter auf `notes/` (Tiefe 0) sammelt etwa 200 ms, zählt nur Namen nach dem ID-Muster, ignoriert Temp-Dateien der App (`.<name>.minimap-<hex>.tmp`) und von Editoren (`~`, `.tmp~`) und erkennt eigene Schreibvorgänge an der geschriebenen `version`; ohne offenen Entwurf übernimmt die Liste einen Stand von außen ohne Rückfrage.
- [x] Vorübergehende Gründe (`missing`, `failed`, `read-only`, halber Text) führen zu bis zu drei erneuten Leseversuchen über etwa 1 s, erst dann „gelöscht“ oder „Datei fehlerhaft“.
- [x] Ein Arbeitsordner mit CRLF (`core.autocrlf=true`) liest sich, Ändern behält CRLF.
- [x] `review` in der Datei kennt nur `open`, `in-review`, `resolved`; „Zugewiesen“ kommt aus dem lokalen Zustelljournal, nie aus der Datei; die Datei enthält keine Nummer, Zustellung, Aufnahme-ID, Session- oder Lauf-ID (S5, N14).
- [x] Bei 1030 px teilt sich die Spalte die rechte Leiste mit dem Chat (Reiter „Chat“ / „Rückmeldungen (n)“); die Seite wird nie verdeckt (N6).
- [x] Statuswörter „Zur Prüfung“, „mehrdeutig“ in Akzent- oder Neutralfarbe, nie Amber oder Blau (N7).

## Comments

- 2026-12-12: nach Spikes 03–07 überarbeitet und triagiert. Aus Spike 07 und S2: Vergleich über den Inhalt statt die Revision, Entwurf übersteht jede Ablehnung, C10 und „Inzwischen gelöscht“. Bekannte, angenommene Lücke (S2): Speichert ein externer Editor in den 2–4 ms zwischen Prüfen und Ersetzen, geht sein Stand ohne Anzeige verloren; `claimReplace` ist [kern-und-ports/09](../../kern-und-ports/issues/09-claim-replace-im-datei-port.md). Hält ein Programm die Datei ohne Lesefreigabe, meldet der Port heute `failed` statt `locked`. Die Anzeige „Von außen geändert“ und das Sammelfenster sind in Spike 07 Entwurf, nicht gemessen.
- 2026-12-12: gebaut in Welle 5 (Branch feature/design-studio-15, Commits 1ccf3ef1f, 6a0542aab, 0f6bc0fec, c6eeb5594, 7e3ecc338, 99eeae71d, 287e4ff90; Merge 51b34126c), Prüfung am Ende. Offen: Marker nur auf dem eingefrorenen Bild beim Markieren, nicht auf der lebenden Seite (native View lässt sich nicht mit App-HTML überdecken); Kommentar-Anfrage auf Tab ohne Prototyp wird still verworfen; Port meldet nur failed, nicht locked.
- 2026-12-13: zur Prüfung (Übergabe feature/design-studio, Stand nach Merge von main #40 und #43). `npm run check`: 9992 Tests bestanden, 2 Zeitüberschreitungen unter Last (setup.test.ts, lint/typbasiert.test.ts), beide allein grün; Build, Budget und fallow grün. `npm run quality:change -- --base acf3455b`: keine neuen Befunde. E2E fake: 216 bestanden, 1 übersprungen (Canvas-Fall einmal in CI Windows 1/3 rot, lokal grün). E2E real (`--stage=real`): 31/31 vor der Politur. Politur gegen den Clickdummy bei 1280 und 1030 px (ein Primärknopf je Ansicht, Fehler rot, Dialoge einheitlich). Offen: Marker nur auf eingefrorenem Bild, nicht auf der lebenden Seite; Port meldet bei gehaltener Datei failed statt locked.
