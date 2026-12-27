# Git-Aktionen ausprobieren

[Clickdummy öffnen](clickdummy.html). Eine Datei, läuft im Desktop-Browser, am besten über einen lokalen Server (`python3 -m http.server` im Repo, dann `http://127.0.0.1:8000/.scratch/git-integration/prototype/git-aktionen/clickdummy.html`); als `file://` geht es auch.

Grundlage ist Ticket [03](../../issues/03-clickdummy-git-aktionen.md) mit den Entscheidungen I3–I15 aus der [Spec](../../spec.md). Der Clickdummy ist eine Kopie der nur lesenden Git-Leiste aus [git/06](../../../git/prototype/git-leiste/README.md); Verlauf, Graph, Details und Diff sind unverändert von dort. Neu sind die Aktionen, die Rückfragen und das Terminal bei einer Anmeldung.

## Runde 1: drei Anordnungen zum Vergleichen

Gewählt: **C** (I17 in der Spec), jetzt Standard. A und B bleiben zum Vergleich.

Umschalten in der Prototyp-Leiste („Anordnung der Aktionen“) oder per Hash:

- **A: am Ort** (`#a`): Der Branch-Name im Kopf ist ein Knopf für die Liste der Branches; Fetch, Pull und Push stehen als Zeichen rechts im Kopf; das Commit-Feld steht oben in „Änderungen“; ＋, − und Verwerfen erscheinen beim Überfahren einer Datei; Stash anlegen sitzt am Kopf von „Änderungen“.
- **B: Knopfzeile** (`#b`): Eine feste Zeile mit Pull, Push, Fetch, Branch und Stash unter dem Kopf; Dateien mit Kästchen zum Vormerken; das Commit-Feld unter der Liste.
- **C: Commit unten** (`#c`): wie A, aber das Commit-Feld bleibt fest am unteren Rand der Leiste.

Mit `#stress` sieht man den Unterschied bei 40 Änderungen: In B rutscht das Commit-Feld unter die Liste, in A steht es oben, in C bleibt es unten sichtbar.

## Runde 3: Übersicht der Branches

**Mischung (entschieden, I18; Standard, `&brui=mix`):** Das Menü unter dem Branch-Namen zeigt die lokalen Branches direkt, mit ✓, ↑↓ zum Upstream und Zeit; Branches in einem Worktree gesperrt. Ganz oben „Remote-Branches · origin 8“ öffnet die Tabelle im Feld nur mit den Branches auf origin: Branch, lokaler Branch, der ihm folgt, letzter Commit mit Autor, „Auschecken“, wenn es noch keinen lokalen gibt, und „Löschen“ (auf origin, nach Rückfrage; nicht für `main`) (`#remoteview`, Rückfrage: `#remoteview&remotedel`). **Löschen lokal (I19):** Mülleimer links vor dem Namen im Menü, gesperrt für den ausgecheckten Branch und Branches in Worktrees.

Die drei Varianten davor, umschaltbar in der Prototyp-Leiste („Runde 3“) oder mit `&brui=section|picker|view`: Jede zeigt die lokalen Branches (✓ der aktuelle, ↑↓ zum Upstream, „Worktree …“, „kein Upstream“) und die Branches auf origin (Stand des letzten Fetch; „lokal“, wenn ein lokaler Branch ihm folgt).

- **Abschnitt in der Leiste** (`#brui=section`): „Branches“ zwischen „Änderungen“ und „Stashes“, Gruppen „Lokal“ und „origin“ (fünf, dann „+n weitere“). Klick auf einen Branch: Wechseln, Name kopieren, Löschen …; auf einen Branch von origin: „Lokal auschecken“ (`git switch --track`). ＋ an „Lokal“ legt einen Branch an, ⟳ an „origin“ holt.
- **Größere Branch-Auswahl** (`#picker`, `#picker&remotetab`): Klick auf den Branch-Namen im Kopf öffnet eine Liste mit Suche und den Reitern „Lokal“ und „origin“; Klick wechselt bzw. checkt aus, Rechtsklick auf einen lokalen Branch zeigt das Menü mit „Löschen …“.
- **Ansicht im Feld** (`#branchview`): „Alle Branches“ im Menü unter dem Branch-Namen öffnet eine Tabelle im Feld mit Upstream, ↑↓, letztem Commit und Autor, „Wechseln“ und „…“ je Zeile, „Auschecken“ bei Branches nur auf origin.

Mit `&stress` dazu: 25 lokale Branches, 38 auf origin, lange Namen.

`git switch --track` trägt den Upstream in `.git/config` ein, wie `push -u` (I14). Das wäre eine zweite Änderung an der Konfiguration.

## Runde 2: Konflikte, Branch löschen, Farben

- **Konflikte nach dem Pull** (I9): `#diverged`, dann „Mergen“ oder „Rebasen“ (oder Knopf „Pull mit Konflikt“ in der Prototyp-Leiste). Unter „Änderungen“ steht „Merge läuft – 2 Konflikte“ mit der Gruppe „Konflikte“ (rotes U); ＋ an einer Konfliktdatei merkt sie als gelöst vor (`git add`). Im Feld unten stehen statt Commit: beim Merge die Nachricht des Merge-Commits, dazu „Abbrechen“ (Rückfrage), „Mit Claude lösen“ (startet die Session „Konflikte lösen“, die nach kurzer Zeit beide Dateien löst und vormerkt) und „Fortsetzen“ (erst ohne offene Konflikte). Direkt: `#merging`, `#rebasing`, `#merging&claude`, `#resolved`, `#merging&abort`. Der Schalter „Arbeitsordner: Merge mit Konflikt“ aus git/06 zeigt jetzt denselben Zustand.
- **Branch löschen**, zwei Varianten (Prototyp-Leiste oder `&delui=menu|context`): „Eintrag im Menü“ (jetzt: „Branch löschen …“ mit Auswahl im Dialog) oder „Rechtsklick auf einen Branch“ in der Liste der Branches mit „Wechseln“, „Name kopieren“, „Löschen …“ (`#branchctx`). Gesperrt mit Grund, wenn ausgecheckt oder in einem Worktree.
- **Diff-Farben** (`&diffc=accent|green|mono`): Grün/Rot (entschieden, I20; Standard), Blau/Rot aus git/06, oder nur Schrift ohne Hintergrund. Ansehen mit `#diff=2c52606:5&diffc=green`.
- **Branch-Linien** (`&lanes=stage|own|gray`): Stufentöne wie die Board-Spalten (entschieden, I21; Standard), eigene gedämpfte Töne nur für den Graphen, oder alles grau.

## Echt und erfunden

**Echt:** Verlauf, Commits, Dateien und Diffs dieses Repos (aus git/06).
**Erfunden:** Änderungen im Arbeitsordner, Upstream (main ist 2 zurück), Branches, Stashes, Sessions, die Passphrase-Abfrage. Ein Commit erscheint oben im Verlauf; ein Branch-Wechsel ändert nur den Namen, der Verlauf bleibt der von main. Nichts wird gespeichert außer Anordnung, Breite und zugeklappten Abschnitten (localStorage, „Zurücksetzen“ löscht sie).

## Zum Durchklicken

1. **Vormerken:** ＋ an einer Datei (A, C) oder Kästchen (B); − nimmt zurück. „Alle vormerken“, „Alle zurücknehmen“ an den Gruppen.
2. **Commit:** Nachricht schreiben, „Commit (n)“ oder ⌘/Strg+Enter. Der Pfeil daneben: „Commit & Push“, „Letzten Commit ändern (Amend)“. Amend auf einem gepushten Commit fragt nach (I10); danach geht Push nur als Force Push (`--force-with-lease`) (I5).
3. **Nachricht vorschlagen:** ✦ im Feld (I10); während es läuft, bricht ✕ ab. Steht schon Text da, fragt es vor dem Ersetzen.
4. **Fetch, Pull, Push:** im Kopf (A, C) oder in der Knopfzeile (B). Der Befehl steht als Zeile unter dem Kopf, mit „Abbrechen“. Mit „Push fragt nach Passphrase“ klappt ein Terminal auf (I6), Enter macht weiter. „Stand: …“ zeigt den letzten Fetch (I7).
5. **Pull bei Divergenz** (`#diverged`): „Mergen“, „Rebasen“, „Abbrechen“ (I8).
6. **Push abgewiesen** (`#force`): „Force Push“ (I5, I22), führt `git push --force-with-lease` aus.
7. **Branches:** Klick auf den Branch-Namen (A, C) oder „Branch“ (B). Branches in einem Worktree sind gesperrt (I12). Wechsel mit Änderungen bietet „Stashen & wechseln“ (I11, I24); beim Zurückwechseln fragt es, ob der Stash wieder angewendet wird. „Neuer Branch …“ setzt keinen Upstream; der erste Push nutzt `-u` (I14). „Branch löschen …“: bei `codex/reliability-performance-quality` (nicht zusammengeführt) folgt die Rückfrage für `-D` (I5).
8. **Stashes:** anlegen mit optionaler Nachricht; Klick auf einen Stash: Anwenden, Anwenden und entfernen, Löschen (I15).
9. **Verwerfen:** ↺ an einer Datei oder an „Geändert“; die Rückfrage nennt die Dateien und neue Dateien eigens (I5).
10. **Laufende Session** (I4): Solange „Session läuft im Ordner“ an ist, nennen Pull, Wechsel, Verwerfen, Stash und Anwenden die Session in der Rückfrage. Aus: diese Aktionen laufen ohne Rückfrage (Verwerfen fragt trotzdem).
11. **Prototyp-Leiste:** Anordnung, viele Daten, Session, Passphrase, die Schalter aus git/06 und das Protokoll der Git-Befehle.

## Direkt in einen Zustand

- `#a`, `#b`, `#c`: Anordnung; `&message`: Nachricht schon im Feld
- `#a&stress`: 40 Änderungen, 25 Branches (3 in Worktrees), 12 Stashes, lange Namen
- `#a&branches`: Liste der Branches offen; `#a&commitmenu`, `#a&stashmenu`
- `#a&discard`, `#a&switch`, `#a&newbranch`, `#a&stash`: Rückfragen
- `#a&diverged`, `#a&force`: Pull bei Divergenz, Push abgewiesen
- `#a&running`: Push wartet auf die Passphrase
- `#a&suggest`: Vorschlag läuft
- `&nosessions`: keine Session im Ordner; `&panel`: Prototyp-Leiste offen
- Alle Einstiege aus git/06 gelten weiter (`#commit=…`, `#diff=…`, `#branch`, `#conflict` …)

## Offen für die nächste Runde

- Auschecken eines Remote-Branches mit `--track`: klärt das ADR (Ticket 02).
