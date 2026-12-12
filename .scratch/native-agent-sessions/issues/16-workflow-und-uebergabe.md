# 16: Native Sessions mit Workflow und Arbeitskopie verbinden

**What to build:** Die verifizierte native Session optional aus einem Ticket oder Feature starten und ihre Arbeitskopie gezielt an Editor oder Terminal übergeben.

**Type:** task

**Blocked by:** 09, 13

**Status:** needs-triage

## Umfang

- Bestehende Session-Verknüpfungen, Vorlagen und Worktree-Aktionen weiterverwenden. Vorlagen- und Autopilot-Starts erhalten eigene Einstiegspunkte. Die Abnahme dieses Tickets betrifft die manuelle Nutzung des Workflow-Boards.
- Die Übergabe öffnet den gebundenen Ordner mit einem eigenen Rechtekontext. Eine echte Chat↔CLI-Fortsetzung setzt anbieterbezogen bestätigte Session-Identität und exklusives Schreiben voraus. Git-Funktionen richten sich nach den bestehenden ADRs.

## Abnahmekriterien

- [ ] Ein Nutzer kann eine vorhandene native Session mit einem Ticket oder Feature verknüpfen und von dort zur selben Session-ID zurückkehren. Die Zuordnung wird auf der lokalen Übersichtsfläche korrekt angezeigt.
- [ ] Ein manueller Start vom Workflow-Board verwendet ausdrücklich gewählte Session-Art, Arbeitsordner, Vorlagenkontext und Session-Ziel. Der Wechsel der Art ändert Vorlagentext und Zuordnung nur nach den bestehenden Regeln. Alte Terminal- und öffentliche Board-Verweise bleiben lesbar.
- [ ] Ein neu angelegter Worktree verwendet nach Bestätigung dieselbe Anlage und Vorbereitung wie bestehende Sessions. Bei einem Fehler bleiben Worktree-Stand und Ursache sichtbar. Wiederholen verwendet dieselbe Arbeitskopie oder fordert eine bewusste neue Wahl.
- [ ] **In Editor öffnen** und **Shell hier öffnen** zeigen die betreffende Arbeitskopie. Aus der Vorschau ist bei unterstütztem Editor die aktuelle Datei und Zeile übergebbar. Die Shell erhält einen eigenen Prozess und übernimmt keine Freigaben aus der Agenten-Session.
- [ ] Der Arbeitsordner entspricht auch nach UI-Wechsel, Wiederaufnahme und paralleler Terminal-Session der gewählten Arbeitskopie. Ein belegter oder ungeprüfter Worktree wird durch bestehende Bereinigungspfade nicht entfernt.
- [ ] Die UI bietet Fortsetzung desselben Threads in einer anderen Oberfläche nur mit protokolliertem Nachweis je Anbieter an. Fehlt der Nachweis, bleiben kopierbarer Kontext und der separate Terminal- oder Editor-Einstieg verfügbar.
- [ ] Eine gemeinsam gespeicherte Ticket-Referenz verrät keine lokalen Zugriffsdaten und bleibt verständlich, wenn die verknüpfte Session auf dem Rechner fehlt.

## Comments
