# Artius Browser — Italiano

[Lingue](README.md) · [Schermate](../README.md#screenshots) · [Formati e comandi](reference.md)

Artius Browser si apre nella barra laterale di ComfyUI e permette di sfogliare immagini, video, audio, modelli 3D e workflow salvati. Puoi confrontare i risultati, leggere i dati di generazione e riutilizzare i file nel grafo o nell’app.

## Funzionalità

| | In evidenza |
| --- | --- |
| <img src="../img/features/native-comfyui.webp" width="230" alt="Pannelli laterali chiaro e scuro accanto a un grafo di nodi"> | **Un pannello laterale nativo di ComfyUI**<br>• Il pannello segue per impostazione predefinita il tema e la lingua di ComfyUI, anche quando li cambi mentre lo usi.<br>• I colori e la forma dei controlli riprendono il tema attivo. Nella barra degli strumenti compatta puoi tenere solo i comandi che usi. |
| <img src="../img/features/large-libraries.webp" width="230" alt="Galleria di miniature collegata a un’impronta e a un database"> | **Progettato per librerie di grandi dimensioni**<br>• Un catalogo locale indicizzato calcola gli hash dei contenuti (BLAKE3 per impostazione predefinita) e conserva le miniature nella cache. La galleria carica i risultati per pagina e disegna solo le righe vicine alla zona visibile.<br>• La scansione automatica aggiunge i file di output noti al termine di ogni generazione mentre il resto della coda continua. Cerca per nome del file, prompt o nome del modello. |
| <img src="../img/features/video-hover.webp" width="230" alt="Il puntatore avvia un’anteprima video senza audio nella galleria"> | **Anteprime video direttamente nella galleria**<br>• Passa il puntatore sopra un video per riprodurlo senza audio. Per formati come ProRes MOV, FFmpeg può generare una breve copia e conservarla nella cache. La miniatura resta visibile finché non è pronto un fotogramma.<br>• Salva il primo o l’ultimo fotogramma dal menu della miniatura, o uno qualsiasi dal visualizzatore, direttamente nella libreria di output. |
| <img src="../img/features/video-compare.webp" width="230" alt="Due versioni cromatiche della stessa scena, con un divisore e una timeline condivisa"> | **Confronta i video fotogramma per fotogramma**<br>• Riproduci due clip **affiancate** o trascina il **divisore** per confrontare le due viste sovrapposte. Confronta tre o quattro clip in una griglia.<br>• Riproduci, salta a un punto o avanza di un fotogramma in sincrono. Ingrandisci con la rotellina e sposta la vista con il tasto centrale del mouse per esaminare la stessa area in ogni clip.<br>• Confronta anche le immagini con un divisore o in griglia e visualizzale a dimensione reale. |
| <img src="../img/features/reuse-results.webp" width="230" alt="Un file e i suoi metadati incorporati raggiungono l’ingresso di un nodo"> | **Riutilizza file, prompt e workflow**<br>• Trascina i file sui nodi di caricamento nativi, sul grafo in Nodes 2.0 o su ingressi compatibili in modalità app.<br>• Leggi i prompt incorporati e i parametri disponibili nel visualizzatore. Quando il grafo eseguito consente di identificarli, vengono mostrati anche il seed principale e le LoRA applicate. Puoi copiare il prompt o il workflow incorporato.<br>• Apri i workflow salvati o passa a una scheda già aperta in ComfyUI. Per i workflow senza anteprima viene generata una copertina e salvata nella cache. |

<details>
<summary>Funzionalità in dettaglio</summary>

- **Trovare i file.** Esplora le cartelle di input, output e quelle aggiuntive in elenco o ad albero. Puoi includere le sottocartelle, ordinare per data di modifica e mostrare i nomi sotto le miniature. La ricerca per nome e testo cerca anche nei prompt e nei nomi dei modelli. La scansione automatica aggiunge i file di output noti al termine di ogni generazione mentre la coda continua.
- **Confrontare i risultati.** Usa il divisore scorrevole per due immagini o una griglia per tre o quattro. Per due video puoi scegliere tra affiancamento e divisore. Per tre o quattro si usa la griglia. La riproduzione e lo scorrimento fotogramma per fotogramma sono sincronizzati. Ingrandisci con la rotellina e sposta la vista trascinando con il tasto centrale.
- **Vedere le anteprime e salvare fotogrammi.** Passa sopra un video compatibile per riprodurlo senza audio. Salva il primo o l’ultimo fotogramma dal menu della miniatura, oppure scegli un fotogramma nel visualizzatore. I PNG finiscono in `Images/Extracted-Frames` nella cartella di output. L’audio mostra la forma d’onda e i modelli 3D si aprono nel visualizzatore di ComfyUI.
- **Leggere i metadati.** I prompt positivo e negativo sono in cima al visualizzatore. Artius legge i metadati di ComfyUI e di fonti compatibili come AUTOMATIC1111. Quando riconosce il percorso di generazione eseguito, mostra il seed del campionatore principale e i modelli usati, comprese le LoRA in ordine di applicazione con le intensità registrate. Puoi copiare i prompt, i parametri o il workflow incorporato disponibili.
- **Riutilizzare e organizzare i file.** Trascina i file sul grafo o su un nodo compatibile in Nodes 2.0, oppure su un ingresso compatibile in modalità app. Aggiungi i preferiti dalla galleria o dal visualizzatore, scarica la selezione, esporta i prompt come testo o ZIP e copia i percorsi completi. Lo spostamento nel cestino richiede conferma.
- **Aprire i workflow.** Sfoglia i workflow salvati nel profilo corrente e ordinali per cartella. Il filtro dei workflow aperti mostra quelli già presenti nelle schede di ComfyUI. Fai clic per aprire un workflow o selezionare la relativa scheda. Se manca un’anteprima, Artius genera una copertina e la conserva nella cache.
- **Personalizzare il pannello.** Il tema e la lingua seguono ComfyUI per impostazione predefinita. Nelle impostazioni di Artius Browser puoi cambiarli, scegliere il colore di accento e decidere quali comandi mostrare. Assegna una scorciatoia per aprire il browser nelle impostazioni della tastiera di ComfyUI.

</details>

## Installazione e avvio

Cerca **Timesaver Artius Browser** in ComfyUI Manager o segui le [istruzioni di installazione manuale](../README.md#install). Riavvia ComfyUI, ricarica la pagina e apri **Browser** nella barra laterale. FFmpeg e ffprobe aggiungono metadati, forme d’onda e conversione dei file. Se il browser può riprodurre il video, puoi salvarne i fotogrammi anche senza FFmpeg.

## Se manca un file

Controlla la scansione automatica, la cartella selezionata e i filtri attivi, poi aggiorna l’elenco. Se manca l’accesso a una cartella, controlla i permessi. Per un problema ricorrente, consulta la [diagnostica](reference.md#diagnostics).
