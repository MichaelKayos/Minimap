---
schema_version: 3
id: "pr-delivery-system-p-lesen-213498c"
title: "Delivery System P: Kanal unter Windows bei gleichzeitigem Schreiben"
stage: "in-review"
assignees: []
collaborators: []
claim:
  status: "open"
  since: null
blocked_by: []
arbeitsstand: null
branch: "delivery-system/p-lesen-wiederholen"
base: "delivery-system/v1"
worktree: null
created_at: "2026-12-29T18:12:33.424Z"
updated_at: "2026-12-29T18:12:33.424Z"
github: null
---

# Delivery System P: Kanal unter Windows bei gleichzeitigem Schreiben

`pr-delivery-system-p-lesen-213498c` · noch nicht auf GitHub · Stufe: in-review

## Worum es geht

**Was:** Kann Git unter Windows ein Objekt einen Augenblick lang nicht lesen, versucht es der Kanal-Befehl noch einmal, statt abzubrechen.

**Nutzen:** Schrieben zwei Befehle zugleich in denselben Klon, brach unter Windows manchmal einer davon ab. Das machte auch die volle CI des Hauptprojekts rot.

**Outcome:** Im Belastungslauf unter Windows scheiterten vorher 8 von 1050 Aufrufen, nachher keiner von 1038.

**Vorhaben:** neben der Roadmap

## Tickets

- `.scratch/delivery-system/issues/33-kurz-unlesbares-objekt-unter-windows.md` · Nachprüfen

## Von Hand prüfen

- Nichts; der Fehler zeigt sich nur beim gleichzeitigen Schreiben unter Windows.

## Offen

- Die volle CI unter Windows hat diesen Stand noch nicht gesehen, nur der Belastungslauf.
- Bei einem echten Fehler im eigenen Klon dauert die Meldung bis zu drei Sekunden länger.

## Änderungen

<details>
<summary>Für Reviewer</summary>

- Erster Commit: nur `channel.mjs`, damit ihn das Hauptprojekt (#372) allein übernehmen kann.
- Wiederholt werden nur Schritte ohne Wirkung außerhalb des eigenen Klons. Der Push läuft nur bei den bekannten Meldungen noch einmal, mit demselben Commit; doppelt ankommen kann er nicht.
- Beleg: Lauf 52581404017 auf dem Wegwerf-Branch `ci/kanal-windows-1`. `src/` ist unverändert.

</details>

## Prüfung

<details>
<summary>Checks auf dem letzten Commit</summary>

- [x] Tests beider Skills gegen echtes Git unter Linux, Typprüfung, `quality:change`, `check:push`: bestanden
- [x] Belastungslauf unter Windows, alt gegen neu
- [ ] CI auf dem letzten Commit
- [ ] Unabhängige Prüfung

</details>

## Kommentare
