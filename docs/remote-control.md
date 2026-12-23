# Remote Control

Eine Kopplung gilt für alle offenen Projekte dieses Minimap-Profils. Auch später geöffnete Projekte und neu gestartete Sessions erscheinen auf dem Handy. Der Rechner muss wach bleiben und Minimap muss laufen. Das Schließen einer Chatansicht beendet die Freigabe nicht.

## Handy koppeln

1. Handy und Rechner ins gleiche vertrauenswürdige WLAN bringen. In der Titelleiste von Minimap das Smartphone-Symbol neben der Suche öffnen und **Remote Control aktivieren** wählen.
2. Den QR-Code mit der Handykamera scannen und im normalen Browser öffnen. Wer ihn sieht und Netzzugriff hat, kann auf die Sessions aller offenen Projekte zugreifen. Der Code gilt einmal für 30 Minuten. Bei Bedarf Remote Control aus- und wieder einschalten.
3. Sobald das Handy unter **Gekoppelte Geräte** erscheint, die Seite im Browser als Lesezeichen speichern. Beim nächsten Mal genügt das Lesezeichen, sobald Remote Control aktiv ist.
4. Eine Session aus der Liste wählen. Über **Sessions** zurückkehren. Die Seite hält nicht abgeschickte Texte pro Session getrennt, bis die Seite neu geladen wird.
5. Über **Weiteres Gerät koppeln** für jedes weitere Handy einen eigenen Code anfordern. Es sind bis zu 16 Geräte möglich. Vergleiche die sechs Zeichen neben „Live“ auf dem Handy mit der Gerätezeile am Rechner, bevor du Rechte vergibst.

## Zugriff verwalten

Eine Kopplung gilt 90 Tage für das jeweilige Browserprofil. Das Handy speichert das Zugangsgeheimnis im lokalen Browserspeicher. Unter `~/.minimap-remote/` liegen auf dem Rechner ein Prüfwert, eine Gerätekennung, die Geräteart, der Ablaufzeitpunkt und die Freigabe für zusätzliche Eingaben. Nach dem Wechsel der Adresse, im privaten Modus oder nach dem Löschen der Browserdaten erneut koppeln. Frühere Kopplungen für Einzelchats erhalten keinen allgemeinen Zugriff.

- Ein gekoppeltes Gerät kann laufende Sessions lesen und Aufträge senden. Diese Aufträge können über den Agenten im Rahmen seiner Rechte Änderungen bewirken.
- **Freigaben und Terminaleingaben erlauben** ist pro Gerät anfangs ausgeschaltet. Die Option erlaubt Antworten auf Rückfragen, das Erteilen von Freigaben und die Bedienung verbundener Session-Terminals. Nur für eigene, vertrauenswürdige Geräte aktivieren.
- **Entfernen** widerruft den Zugang für ein Gerät. **Alle Geräte entfernen und beenden** beendet den Zugriff aller Geräte. **Remote Control beenden** pausiert den Zugriff bei erhaltenen Kopplungen. Bereits begonnene Aufträge laufen weiter. Angezeigte Texte können auf dem Handy sichtbar bleiben.

## Installation und Benachrichtigungen

**Installieren** öffnet den Installationsdialog, wenn der Browser ihn anbietet. Andernfalls im Browsermenü „Zum Home-Bildschirm“ verwenden. Bei getrenntem Speicher den Zugangscode aus dem Kopplungsdialog in der installierten App eingeben. Je nach Browser ist ein vertrauenswürdiges Zertifikat erforderlich. Der Service Worker speichert keine Sitzungsdaten und zeigt bei fehlender Verbindung einen Hinweis.

**Benachrichtigen** meldet Rückfragen im beobachteten Chat bzw. in der geöffneten Übersicht, solange der Browser die Verbindung aufrechterhält. Die Benachrichtigung nennt keine Inhalte. Bei geschlossener App oder angehaltenem Browser gibt es keinen Zustelldienst im Hintergrund.

## Welche Sessions lassen sich bedienen?

Die Liste und der ausgewählte Chat erhalten Änderungsmeldungen über eine authentifizierte HTTPS-Verbindung. Die Seite gleicht den Stand zusätzlich alle 15 Sekunden ab und versucht nach Verbindungsverlust eine erneute Verbindung. Die Liste aktualisiert sich bei Änderungen und nennt Projekt, Anbieter und Status. Geschlossene Projekte, beendete und archivierte Sessions fehlen. Minimap startet keinen zweiten Schreiber für eine Session.

- Native Chats zeigen die letzten zwölf Beiträge, begrenzt auf 4.000 Zeichen Eingabe und 16.000 Zeichen Antwort pro Beitrag. Freie Chats nehmen Aufträge an. Während eines Laufs sind zusätzliche Nachrichten möglich, wenn der Anbieter sie unterstützt. Auf Geräten mit Zusatzrechten erscheinen offene Fragen und Freigabeanfragen. Vor dem Bestätigen den Befehl oder die Dateiänderung prüfen. Die bestehende Berechtigungsprüfung des Anbieters bleibt wirksam. Der erste Auftrag und der nächste Auftrag nach einem unbeaufsichtigten Profil laufen im Lesemodus. Sonst übernimmt Minimap Modell, Denkaufwand und zulässiges Profil ohne zusätzliche Shell-Freigabe.
- Bei verbundenen Session-Terminals zeigt das Handy den sichtbaren Bildschirm mit Schreibmarke. Geräte mit Zusatzrechten können Text einfügen und Tasten senden. Enter und Strg+C erfordern eine Bestätigung. Bei geändertem Bildschirm die aktuelle Eingabe erneut prüfen. Die normale Auftragsfunktion nimmt Text nur bei einer freien, eindeutig zugeordneten und leeren Claude-Eingabe an. Minimap prüft vor Enter, ob der Text tatsächlich in dieser Eingabe steht. Bei unklarer Bestätigung vor erneutem Senden am Rechner nachsehen.
- Sessions in anderen Apps oder ohne aktive Verbindung zur Eingabe bleiben lesbar, soweit die Übersicht Nachrichten kennt. Das Handy übernimmt kein fremdes Terminal.

## Netzwerk und HTTPS

Für einen Verbindungstest ohne angemeldeten Anbieter unter Windows nach `npm run build:win` in PowerShell `& .\dist\win-unpacked\Minimap.exe --test-remote-control` starten. Eine laufende Freigabe vorher beenden. Im Testfenster den QR-Code scannen und am Handy den Verbindungstest in der Sessionliste öffnen und eine Testnachricht senden. Der Rechner bestätigt den Empfang, ohne eine Session oder einen Ordner zu öffnen. Der Test endet beim Schließen des Fensters oder nach 30 Minuten. Eine erfolgreiche Prüfung am Rechner allein sagt nichts über die Erreichbarkeit vom Handy aus.

Vor dem QR-Code prüft Minimap den lokalen HTTPS-Endpunkt und sucht unter Windows nach eingehenden Blockierregeln für die App. Diese Prüfung ist nur lesend und erfasst nicht alle möglichen Netzwerkregeln. Eine fehlende Meldung garantiert keine Verbindung vom Handy. Minimap wählt eine private IPv4-Adresse und lauscht während der Freigabe auf TCP-Port 47831. Die App richtet keine Portweiterleitung ein und ändert die Firewall nicht. Wenn die Seite nicht erreichbar ist, die Adresse, die lokale Firewall und die Trennung von WLAN-Geräten im Router prüfen.

Minimap erzeugt lokal ein selbstsigniertes Zertifikat. Das Handy kann deshalb eine Zertifikatswarnung anzeigen. Das Zertifikat allein bestätigt dem Browser die Identität des Rechners nicht. Vor dem Koppeln den SHA-256-Fingerabdruck im Zertifikatsdialog des Handys mit dem Wert unter **Zertifikat · SHA-256** am Rechner vergleichen. Wenn die Prüfung nicht möglich ist, ein bereits vertrauenswürdiges Zertifikat verwenden. Bei Zweifeln die Verbindung abbrechen. Für ein bereits vertrauenswürdiges Zertifikat in `~/.minimap-remote/` die Dateien `cert.pem` (Zertifikat mit Kette für die private IPv4-Adresse) und `key.pem` (passender privater Schlüssel) hinterlegen. Die privaten Schlüssel bleiben auf dem Rechner. Das Verzeichnis nur für das eigene Konto lesbar machen.
