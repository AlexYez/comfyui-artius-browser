# Artius Browser — Italiano

[Lingue](README.md) · [Schermate](../README.md#screenshots) · [Formati e comandi](reference.md)

Artius Browser si apre nella barra laterale di ComfyUI e permette di sfogliare immagini, video, audio, modelli 3D e workflow salvati. Puoi confrontare i risultati, leggere i dati di generazione e riutilizzare i file nel grafo o nell’app.

## Funzionalità

- **Trovare i file.** Esplora le cartelle di input, output e quelle aggiuntive in elenco o ad albero. Puoi includere le sottocartelle, ordinare per data di modifica e mostrare i nomi sotto le miniature. La ricerca per nome e testo cerca anche nei prompt e nei nomi dei modelli. La scansione automatica aggiunge i file di output noti al termine di ogni generazione mentre la coda continua.
- **Confrontare i risultati.** Usa il divisore scorrevole per due immagini o una griglia per tre o quattro. Per due video puoi scegliere tra affiancamento e divisore. Per tre o quattro si usa la griglia. La riproduzione e lo scorrimento fotogramma per fotogramma sono sincronizzati. Ingrandisci con la rotellina e sposta la vista trascinando con il tasto centrale.
- **Vedere le anteprime e salvare fotogrammi.** Passa sopra un video compatibile per riprodurlo senza audio. Salva il primo o l’ultimo fotogramma dal menu della miniatura, oppure scegli un fotogramma nel visualizzatore. I PNG finiscono in `Images/Extracted-Frames` nella cartella di output. L’audio mostra la forma d’onda e i modelli 3D si aprono nel visualizzatore di ComfyUI.
- **Leggere i metadati.** I prompt positivo e negativo sono in cima al visualizzatore. Artius legge i metadati di ComfyUI e di fonti compatibili come AUTOMATIC1111. Quando riconosce il percorso di generazione eseguito, mostra il seed del campionatore principale e i modelli usati, comprese le LoRA in ordine di applicazione con le intensità registrate. Puoi copiare i prompt, i parametri o il workflow incorporato disponibili.
- **Riutilizzare e organizzare i file.** Trascina i file sul grafo o su un nodo compatibile in Nodes 2.0, oppure su un ingresso compatibile in modalità app. Aggiungi i preferiti dalla galleria o dal visualizzatore, scarica la selezione, esporta i prompt come testo o ZIP e copia i percorsi completi. Lo spostamento nel cestino richiede conferma.
- **Aprire i workflow.** Sfoglia i workflow salvati nel profilo corrente e ordinali per cartella. Il filtro dei workflow aperti mostra quelli già presenti nelle schede di ComfyUI. Fai clic per aprire un workflow o selezionare la relativa scheda. Se manca un’anteprima, Artius genera una copertina e la conserva nella cache.
- **Personalizzare il pannello.** Il tema e la lingua seguono ComfyUI per impostazione predefinita. Nelle impostazioni di Artius Browser puoi cambiarli, scegliere il colore di accento e decidere quali comandi mostrare. Assegna una scorciatoia per aprire il browser nelle impostazioni della tastiera di ComfyUI.

## Installazione e avvio

Cerca **Timesaver Artius Browser** in ComfyUI Manager o segui le [istruzioni di installazione manuale](../README.md#install). Riavvia ComfyUI, ricarica la pagina e apri **Browser** nella barra laterale. FFmpeg e ffprobe aggiungono metadati, forme d’onda e conversione dei file. Se il browser può riprodurre il video, puoi salvarne i fotogrammi anche senza FFmpeg.

## Se manca un file

Controlla la scansione automatica, la cartella selezionata e i filtri attivi, poi aggiorna l’elenco. Se manca l’accesso a una cartella, controlla i permessi. Per un problema ricorrente, consulta la [diagnostica](reference.md#diagnostics).
