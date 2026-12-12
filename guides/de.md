# Artius Browser — Deutsch

[Sprachen](README.md) · [Screenshots](../README.md#screenshots) · [Formate und Bedienung](reference.md)

Artius Browser ist eine Seitenleiste für ComfyUI. Damit findest du Bilder, Videos, Audiodateien, 3D-Modelle und gespeicherte Workflows, vergleichst Ergebnisse und verwendest Dateien im Graphen oder in einer App weiter.

## Funktionen

| | Auf einen Blick |
| --- | --- |
| <img src="../img/features/native-comfyui.webp" width="230" alt="Helle und dunkle Medienseitenleiste neben einem Knotengraphen"> | **Eine native ComfyUI-Seitenleiste**<br>• Die Seitenleiste übernimmt standardmäßig das Design und die Sprache von ComfyUI, auch wenn du beides bei laufender Anwendung änderst.<br>• Farben und Formen der Bedienelemente folgen dem aktiven Design. In der kompakten Werkzeugleiste kannst du auswählen, welche Bedienelemente angezeigt werden. |
| <img src="../img/features/large-libraries.webp" width="230" alt="Vorschaubilder, ein Fingerabdruck und eine miteinander verbundene Datenbank"> | **Für große Medienbibliotheken**<br>• Ein lokaler Index nutzt Inhalts-Hashes (standardmäßig BLAKE3) und zwischengespeicherte Vorschaubilder. Die Galerie lädt Ergebnisse seitenweise und zeichnet nur Zeilen in der Nähe des sichtbaren Bereichs.<br>• Der automatische Scan übernimmt bekannte Ausgabedateien nach jeder Generierung, während die übrige Warteschlange weiterläuft. Suche nach Dateinamen, Prompts und Modellnamen. |
| <img src="../img/features/video-hover.webp" width="230" alt="Ein Mauszeiger startet eine stumme Videovorschau in der Galerie"> | **Videovorschau direkt in der Galerie**<br>• Fahre mit der Maus über ein Video, um es ohne Ton abzuspielen. Für Formate wie ProRes MOV kann FFmpeg eine kurze Kopie erstellen und zwischenspeichern. Bis ein Videobild bereit ist, bleibt das Vorschaubild sichtbar.<br>• Speichere das erste oder letzte Bild über das Menü der Miniatur oder ein beliebiges Einzelbild in der Vollansicht direkt in der Ausgabebibliothek. |
| <img src="../img/features/video-compare.webp" width="230" alt="Zwei Farbvarianten derselben Szene mit Schieberegler und gemeinsamer Zeitleiste"> | **Videos Bild für Bild vergleichen**<br>• Spiele zwei Clips **nebeneinander** ab oder bewege den **Schieberegler**, um zwischen den überlagerten Ansichten zu vergleichen. Drei oder vier Clips erscheinen in einem Raster.<br>• Spiele die Clips synchron ab, springe an eine Stelle oder gehe Einzelbild für Einzelbild weiter. Zoome mit dem Mausrad und verschiebe die Ansicht mit der mittleren Maustaste, um in jedem Clip denselben Bereich zu prüfen.<br>• Auch Bilder lassen sich mit Schieberegler oder im Raster vergleichen und in Original-Pixelgröße ansehen. |
| <img src="../img/features/reuse-results.webp" width="230" alt="Eine Datei und ihre eingebetteten Metadaten werden zu einem Node-Eingang geführt"> | **Dateien, Prompts und Workflows wiederverwenden**<br>• Ziehe Dateien in native Lade-Nodes, auf den Graphen in Nodes 2.0 oder auf kompatible Eingaben im App-Modus.<br>• Lies eingebettete Prompts und verfügbare Generierungsparameter in der Vollansicht. Wenn der ausgeführte Graph sie erkennen lässt, werden auch der Haupt-Seed und die verwendeten LoRAs angezeigt. Prompt und eingebetteter Workflow lassen sich kopieren.<br>• Öffne gespeicherte Workflows oder wechsle zu bereits geöffneten ComfyUI-Tabs. Fehlt die Vorschau, erstellt und speichert Artius ein Vorschaubild. |

<details>
<summary>Funktionen im Detail</summary>

- **Dateien finden.** Durchsuche Eingabe-, Ausgabe- und weitere Ordner in einer Liste oder Baumansicht. Du kannst Unterordner einbeziehen, nach Änderungsdatum sortieren und Dateinamen unter den Vorschaubildern anzeigen. Die Suche nach Name und Text durchsucht auch Prompts und Modellnamen. Der automatische Scan erfasst bekannte Ausgabedateien nach jeder abgeschlossenen Generierung, während die Warteschlange weiterläuft.
- **Ergebnisse vergleichen.** Vergleiche zwei Bilder mit einem Schieberegler oder drei bis vier in einem Raster. Zwei Videos lassen sich nebeneinander oder mit einem Schieberegler vergleichen. Drei oder vier erscheinen im Raster. Wiedergabe und Einzelbildsteuerung laufen synchron. Zoome mit dem Mausrad und verschiebe die Ansicht mit gedrückter mittlerer Maustaste.
- **Vorschau und Einzelbilder.** Fahre mit der Maus über ein kompatibles Video, um es stumm abzuspielen. Speichere das erste oder letzte Bild über das Menü der Kachel oder wähle ein Bild in der Vollansicht. Die PNG-Datei landet in `Images/Extracted-Frames` im Ausgabeordner. Audiodateien haben eine Wellenformvorschau, 3D-Modelle öffnen sich in der ComfyUI-Ansicht.
- **Generierungsdaten ansehen.** Positiver und negativer Prompt stehen oben in der Vollansicht. Artius liest ComfyUI-Metadaten und kompatible Formate wie AUTOMATIC1111. Wenn sich der ausgeführte Generierungspfad ermitteln lässt, zeigt die Ansicht den Seed des Hauptsamplers und die verwendeten Modelle an. LoRAs erscheinen in Anwendungsreihenfolge mit den gespeicherten Stärken. Verfügbare Prompts, Parameter und eingebettete Workflows lassen sich kopieren.
- **Dateien wiederverwenden und sortieren.** Ziehe Dateien in Nodes 2.0 auf den Graphen oder kompatible Nodes, im App-Modus auf passende Eingaben. Speichere Favoriten in der Galerie oder Vollansicht, lade eine Auswahl herunter, exportiere Prompts als Text oder ZIP und kopiere vollständige Pfade. Vor dem Verschieben in den Papierkorb fragt Artius nach.
- **Workflows öffnen.** Durchsuche gespeicherte Workflows im aktuellen Profil und sortiere sie nach Ordnern. Der Filter für geöffnete Workflows zeigt Workflows, die bereits in ComfyUI geöffnet sind. Ein Klick öffnet den Workflow oder wechselt zu seinem Tab. Fehlt eine Vorschau, erstellt und speichert Artius ein Vorschaubild.
- **Seitenleiste anpassen.** Design und verfügbare Oberflächensprache folgen standardmäßig ComfyUI. In den Einstellungen von Artius Browser kannst du sie überschreiben, eine Akzentfarbe wählen und sichtbare Bedienelemente festlegen. Lege in den Tastatureinstellungen von ComfyUI einen Kurzbefehl zum Öffnen fest.

</details>

## Installation und Start

Suche im ComfyUI Manager nach **Timesaver Artius Browser** oder folge der [Anleitung zur manuellen Installation](../README.md#install). Starte ComfyUI neu, lade die Seite neu und öffne **Browser** in der Seitenleiste. FFmpeg und ffprobe ergänzen Metadaten, Wellenformen und Medienkonvertierung. Kann der Browser ein Video abspielen, lässt sich auch ohne FFmpeg ein Einzelbild speichern.

## Wenn eine Datei fehlt

Prüfe den automatischen Scan, den gewählten Ordner und die aktiven Filter. Aktualisiere dann die Dateiliste. Falls ein Ordner als nicht lesbar gemeldet wird, prüfe die Zugriffsrechte. Für wiederkehrende Probleme hilft die [Diagnose](reference.md#diagnostics).
