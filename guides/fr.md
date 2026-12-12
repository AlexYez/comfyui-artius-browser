# Artius Browser — Français

[Langues](README.md) · [Captures d’écran](../README.md#screenshots) · [Formats et commandes](reference.md)

Artius Browser se trouve dans la barre latérale de ComfyUI. Retrouvez vos images, vidéos, fichiers audio, modèles 3D et workflows enregistrés, comparez les résultats et réutilisez-les dans un graphe ou une application.

## Fonctionnalités

| | Points forts |
| --- | --- |
| <img src="../img/features/native-comfyui.webp" width="230" alt="Deux barres latérales, claire et sombre, à côté d’un graphe de nœuds"> | **Une barre latérale native de ComfyUI**<br>• Le panneau suit par défaut le thème et la langue de ComfyUI, même quand vous les modifiez en cours d’utilisation.<br>• Les couleurs et la forme des commandes reprennent le thème actif. Gardez les commandes que vous utilisez dans une barre d’outils compacte et configurable. |
| <img src="../img/features/large-libraries.webp" width="230" alt="Une galerie de vignettes reliée à une empreinte et à une base de données"> | **Pensé pour les grandes bibliothèques**<br>• Un catalogue local indexé utilise les empreintes des fichiers (BLAKE3 par défaut) et met les vignettes en cache. La galerie charge les résultats par pages et affiche uniquement les lignes proches de la zone visible.<br>• L’analyse automatique ajoute les fichiers de sortie connus après chaque génération, pendant que le reste de la file continue. Recherchez les noms de fichiers, les prompts et les noms de modèles. |
| <img src="../img/features/video-hover.webp" width="230" alt="Le pointeur déclenche un aperçu vidéo muet dans la galerie"> | **Prévisualiser les vidéos dans la galerie**<br>• Survolez une vidéo pour la lire sans son. Pour les formats comme ProRes MOV, FFmpeg peut générer et mettre en cache une copie courte. La vignette reste visible jusqu’à ce qu’une image soit prête.<br>• Enregistrez la première ou la dernière image depuis le menu de la vignette, ou choisissez une image dans la visionneuse. Elle est enregistrée directement dans la bibliothèque de sortie. |
| <img src="../img/features/video-compare.webp" width="230" alt="Deux étalonnages d’un même plan, avec séparateur et chronologie commune"> | **Comparer les vidéos image par image**<br>• Lisez deux clips **côte à côte** ou faites glisser le **séparateur** pour comparer les deux vues superposées. Comparez trois ou quatre clips dans une grille.<br>• Lisez, parcourez et avancez image par image en synchronisation. Zoomez à la molette et déplacez la vue avec le bouton du milieu pour examiner la même zone dans chaque clip.<br>• Comparez aussi des images avec un séparateur ou en grille et affichez-les à leur taille réelle. |
| <img src="../img/features/reuse-results.webp" width="230" alt="Un fichier et ses métadonnées intégrées rejoignent l’entrée d’un nœud"> | **Réutiliser fichiers, prompts et workflows**<br>• Glissez les fichiers sur les nœuds de chargement natifs, sur le graphe dans Nodes 2.0 ou sur des entrées compatibles en mode application.<br>• Consultez les prompts intégrés et les paramètres disponibles dans la visionneuse. Elle affiche la graine principale et les LoRA appliquées quand le graphe exécuté permet de les identifier. Copiez le prompt ou le workflow intégré.<br>• Ouvrez un workflow enregistré ou revenez à un onglet déjà ouvert dans ComfyUI. Artius génère une couverture mise en cache pour les workflows sans aperçu. |

<details>
<summary>Les fonctionnalités en détail</summary>

- **Retrouver des fichiers.** Explorez les dossiers d’entrée, de sortie et les dossiers supplémentaires en liste ou en arborescence. Incluez les sous-dossiers, triez par date de modification ou affichez les noms sous les vignettes. La recherche par nom et texte couvre aussi les prompts et les noms de modèles. L’analyse automatique ajoute les fichiers de sortie connus après chaque génération, même si la file continue.
- **Comparer des résultats.** Comparez deux images avec un curseur de séparation ou trois à quatre images en grille. Pour deux vidéos, choisissez l’affichage côte à côte ou le curseur. Trois ou quatre vidéos s’affichent en grille. La lecture et le déplacement image par image sont synchronisés. Zoomez à la molette et déplacez la vue en faisant glisser avec le bouton du milieu.
- **Prévisualiser et enregistrer une image vidéo.** Survolez une vidéo compatible pour la lire sans son. Enregistrez la première ou la dernière image depuis le menu de la vignette, ou choisissez une image dans la visionneuse. Le PNG se trouve dans `Images/Extracted-Frames` du dossier de sortie. L’audio dispose d’une forme d’onde et la 3D utilise la visionneuse de ComfyUI.
- **Consulter les métadonnées.** Les prompts positif et négatif apparaissent en haut de la visionneuse. Artius lit les métadonnées de ComfyUI et de sources compatibles comme AUTOMATIC1111. Quand le chemin de génération exécuté est identifiable, la visionneuse affiche la graine du sampler principal et les modèles utilisés, avec les LoRA dans l’ordre d’application et leurs intensités enregistrées. Copiez les prompts, paramètres ou workflows intégrés disponibles.
- **Réutiliser et classer les fichiers.** Déposez-les sur le graphe ou un nœud compatible dans Nodes 2.0, ou sur une entrée compatible en mode application. Ajoutez des favoris depuis la galerie ou la visionneuse, téléchargez la sélection, exportez les prompts en texte ou ZIP et copiez les chemins complets. L’envoi à la corbeille demande confirmation.
- **Ouvrir des workflows.** Parcourez les workflows enregistrés dans le profil actif et triez-les par dossier. Le filtre des workflows ouverts affiche ceux déjà présents dans les onglets ComfyUI. Cliquez pour ouvrir un workflow ou activer son onglet. Une vignette générée et mise en cache remplace l’aperçu quand celui-ci manque.
- **Personnaliser la barre latérale.** Le thème et la langue suivent ComfyUI par défaut. Les réglages d’Artius Browser permettent de les choisir, de modifier la couleur d’accent et de choisir les commandes visibles. Attribuez un raccourci à l’ouverture du navigateur dans les réglages clavier de ComfyUI.

</details>

## Installation et démarrage

Recherchez **Timesaver Artius Browser** dans ComfyUI Manager ou suivez [l’installation manuelle](../README.md#install). Redémarrez ComfyUI, rechargez la page et ouvrez **Browser** dans la barre latérale. FFmpeg et ffprobe donnent accès à davantage de métadonnées, aux formes d’onde et à la conversion. Si le navigateur sait lire la vidéo, il peut aussi en enregistrer des images sans FFmpeg.

## Si un fichier manque

Vérifiez l’analyse automatique, le dossier et les filtres actifs, puis actualisez la liste des fichiers. Si un dossier est signalé comme inaccessible, vérifiez les droits d’accès. Consultez les [instructions de diagnostic](reference.md#diagnostics) si le problème persiste.
