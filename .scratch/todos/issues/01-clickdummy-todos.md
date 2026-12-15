# 01: Clickdummy Todos

**What to build:** Ein Clickdummy, der die Informationsarchitektur der Todos zeigt: Seite „Todos“, Unter-Todos, Verknüpfen mit Epic, Feature und Ticket, Todos an Board und Ticket, Schnellerfassung.

**Type:** prototype

**Status:** resolved

## Abnahmekriterien

- [ ] Seite „Todos“ als Ansichtszeile im Reiter Work, mit offenen Todos gruppiert nach Verknüpfung, „Ohne Verknüpfung“ und eingeklappt „n erledigt“.
- [ ] Ein Todo hat Titel, erledigt, Reihenfolge, höchstens eine Ebene Unter-Todos und höchstens eine Verknüpfung; Umsortieren auch per Tastatur.
- [ ] Verknüpfen, Verknüpfung ändern und lösen über einen Dialog mit Suche; gebrochene Verknüpfungen zeigen den letzten Titel und ein Wort (archiviert, eingestellt, fehlt).
- [ ] Abschnitt „Tickets bei dir“ (Tickets mit `ready-for-human`, nur lesend) lässt sich im Prototyp-Panel an- und abschalten (EXP-02).
- [ ] Todos in den Ticket-Details, neutrale Zahl im Board-Kopf; Variante „Zahl an der Karte“ und „Todos an der Epic-Karte“ als Schalter.
- [ ] Schnellerfassung über Kürzel, Aktion in der App-Suche, Plus der Ansichtszeile und Kontextmenü an Ticket, Feature und Epic, Verknüpfung aus dem Kontext vorbelegt.
- [ ] Kein Amber, keine Zählung in „braucht dich“, keine erklärenden Texte.
- [ ] Zwei Datensätze (dieses Repo, Stress) und Hash-Links für jeden Zustand.

## Answer

Der Nutzer hat den [Clickdummy](../prototype/todos/clickdummy.html) am 15. Dezember 2026 abgenommen. Kanban ist der Einstieg in die persönliche Planung. Tages-, Wochen-, Monats- und Jahresansicht greifen auf dieselben Todos und Unter-Todos zu. Die [Anleitung](../prototype/todos/README.md) beschreibt die Abläufe und die Grenzen der Simulation.

## Comments
- 2026-12-14, Clickdummy gebaut: [prototype/todos/clickdummy.html](../prototype/todos/clickdummy.html), Anleitung und Hash-Links in der [README](../prototype/todos/README.md). Kriterien noch nicht abgehakt; Prüfung durch den Nutzer offen.
