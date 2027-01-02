# Öffnungen und Sichtbarkeit einer Umgebung je Profil

1. Januar 2027 · Angenommen durch die Nutzerentscheidungen E418 bis E420 in [PR #34](https://github.com/Luis85/Minimap-Fork/pull/34). Ergänzt [ADR 0071](0071-der-server-ist-die-engine.md) und [ADR 0072](0072-pluginservice-je-profil.md).

## Anlass

Das letzte Fenster kann schließen, während eine Aufgabe im Ordner noch läuft. Außerdem können zwei Clients denselben Ordner verwenden. Weder die Zahl der Fenster noch die Zahl der gerade laufenden Lesezugriffe reicht aus, um über den Abbau der Dienste zu entscheiden.

## Entscheidung

**E418 · Zuständigkeit.** Ein EnvironmentService je Profil führt die Öffnungsgründe und die Sichtbarkeit jeder Umgebung. Der bestehende Auflöser `EnvironmentServices` verwaltet die Fachdienste. Das Tor prüft weiterhin die Rechte jedes Aufrufers. SessionService und PluginService bleiben für Sitzungen und Erweiterungsinstanzen zuständig.

**E419 · Letztes Fenster.** Ausdrückliche Öffnungen ohne Fenster und laufende umgebungsgebundene Arbeit halten die Umgebung auch nach dem letzten Fenster offen. Reine Lesezugriffe bleiben kurzlebig. Ein Beobachter, der erst mit der Umgebung entsteht, kann sie nicht selbst offen halten. Endet der letzte Grund, endet diese Öffnung genau einmal.

**E420 · Widerruf.** Das Tor sperrt den Zugriff sofort. Der EnvironmentService entfernt nur den Öffnungsgrund des betroffenen Clients. Andere Öffnungen und bereits angenommene Arbeit bleiben geschützt. Eine nur durch Clients oder laufende Arbeit gehaltene Umgebung bleibt für gekoppelte Geräte und die Wiederherstellung unsichtbar. Weder die laufende Arbeit noch ein anderer Client verleihen dem gesperrten Client neue Rechte.

## Folgen und Alternativen

Mit getrennten Bestandslisten müssten Öffner, Fenster und Auflöser weiterhin jeweils ableiten, wann die letzte Öffnung endet. Würde der EnvironmentService auch die Fachdienste erzeugen, müsste er deren Fabriken und kurzlebige Aufrufe kennen. Die gewählte Trennung erhält den vorhandenen Auflöser und gibt ihm eine gemeinsame Quelle für Anfang und Ende.

Beispiel mit zwei Clients und einer Aufgabe im selben Ordner. Nach dem Widerruf von A kann B weiterarbeiten. Wird auch B widerrufen, bleibt die Umgebung bis zum Ende der Aufgabe offen. Danach endet sie, sofern kein weiterer Grund hinzugekommen ist. Ein späterer Lesezugriff darf sie nicht dauerhaft zurückbringen.

[Umsetzung und Abnahme](../../.scratch/architecture/specs/environment-service.md) liegen in [architecture/168](../../.scratch/architecture/issues/168-environment-service.md). Der [Dienst](../../src/main/environment/environment-service.ts) meldet Öffnung, Ende und Sichtbarkeitswechsel getrennt.
