# Artius Browser — Español

[Idiomas](README.md) · [Capturas de pantalla](../README.md#screenshots) · [Formatos y controles](reference.md)

Artius Browser se abre en la barra lateral de ComfyUI. Permite buscar imágenes, vídeos, audio, modelos 3D y flujos de trabajo guardados, comparar resultados y llevar archivos al gráfico o a la aplicación.

## Qué puedes hacer

| | En resumen |
| --- | --- |
| <img src="../img/features/native-comfyui.webp" width="230" alt="Barras laterales clara y oscura junto a un gráfico de nodos"> | **Una barra lateral nativa de ComfyUI**<br>• El panel sigue por defecto el tema y el idioma de ComfyUI, incluso cuando los cambias con la aplicación abierta.<br>• Los colores y la forma de los controles se adaptan al tema activo. Personaliza la barra de herramientas compacta para mostrar los controles que usas. |
| <img src="../img/features/large-libraries.webp" width="230" alt="Galería de miniaturas conectada a una huella y a una base de datos"> | **Pensado para bibliotecas grandes**<br>• Un catálogo local indexado usa hashes del contenido (BLAKE3 por defecto) y guarda las miniaturas en caché. La galería carga los resultados por páginas y dibuja solo las filas cercanas al área visible.<br>• El escaneo automático incorpora los archivos de salida conocidos al terminar cada generación, mientras sigue avanzando la cola. Busca por nombre de archivo, prompt o nombre de modelo. |
| <img src="../img/features/video-hover.webp" width="230" alt="El puntero activa una vista previa de vídeo sin sonido en la galería"> | **Previsualiza vídeos en la propia galería**<br>• Pasa el puntero sobre un vídeo para reproducirlo sin sonido. En formatos como ProRes MOV, FFmpeg puede crear y guardar en caché una copia breve. La miniatura sigue visible hasta que hay un fotograma listo.<br>• Guarda el primer o el último fotograma desde el menú de la miniatura, o cualquier fotograma desde el visor, directamente en la biblioteca de salida. |
| <img src="../img/features/video-compare.webp" width="230" alt="Dos versiones de color de una escena, con un divisor y una línea de tiempo común"> | **Compara vídeos fotograma a fotograma**<br>• Reproduce dos clips **en paralelo** o arrastra el **divisor** para comparar uno superpuesto sobre el otro. Puedes comparar tres o cuatro clips en una cuadrícula.<br>• Reproduce, salta a un punto o avanza fotograma a fotograma en todos los clips a la vez. Amplía con la rueda y desplaza la vista con el botón central para examinar la misma zona de cada clip.<br>• También puedes comparar imágenes con un divisor o en una cuadrícula y verlas a tamaño de píxel real. |
| <img src="../img/features/reuse-results.webp" width="230" alt="Un archivo y sus metadatos incrustados se conectan a la entrada de un nodo"> | **Reutiliza archivos, prompts y flujos de trabajo**<br>• Arrastra archivos a nodos de carga nativos, al gráfico en Nodes 2.0 o a entradas compatibles en el modo aplicación.<br>• Consulta en el visor los prompts incrustados y los parámetros disponibles, entre ellos la semilla principal y las LoRA aplicadas si el gráfico ejecutado permite identificarlas. Copia el prompt o el flujo de trabajo incrustado.<br>• Abre flujos guardados o cambia a pestañas que ya están abiertas en ComfyUI. Los flujos sin vista previa reciben una portada generada que se conserva en caché. |

<details>
<summary>Más detalles sobre las funciones</summary>

- **Buscar archivos.** Explora las carpetas de entrada, salida y las adicionales en una lista plana o en árbol. Puedes incluir subcarpetas, ordenar por fecha de modificación y mostrar los nombres bajo las miniaturas. La búsqueda por nombre y texto también consulta los prompts y los nombres de los modelos. El escaneo automático incorpora los archivos de salida conocidos al terminar cada generación, aunque siga habiendo tareas en cola.
- **Comparar resultados.** Usa un divisor deslizante para dos imágenes o una cuadrícula para tres o cuatro. Con dos vídeos puedes elegir entre verlos en paralelo o con un divisor. Con tres o cuatro se usa la cuadrícula. La reproducción y el avance por fotogramas se sincronizan. Usa la rueda para acercar la imagen y arrastra con el botón central para desplazarla.
- **Previsualizar y guardar fotogramas.** Al pasar el puntero por un vídeo compatible, se reproduce sin sonido. Guarda el primer o el último fotograma desde el menú de la miniatura, o elige uno en el visor. El PNG se guarda en `Images/Extracted-Frames` dentro de la carpeta de salida. El audio tiene una vista de la forma de onda y los modelos 3D se abren en el visor de ComfyUI.
- **Consultar datos de generación.** El visor muestra primero los prompts positivo y negativo. Lee los metadatos de ComfyUI y de fuentes compatibles como AUTOMATIC1111. Cuando puede identificar la ruta ejecutada, muestra la semilla del muestreador principal y los modelos aplicados, incluidas las LoRA en orden con los pesos registrados. Puedes copiar los prompts, los parámetros o el flujo de trabajo incrustado si están disponibles.
- **Reutilizar y organizar archivos.** Arrastra archivos al gráfico o a un nodo compatible en Nodes 2.0, o a una entrada compatible en el modo aplicación. Añade favoritos desde la galería o el visor, descarga la selección, exporta prompts como texto o ZIP y copia las rutas completas. El envío a la papelera requiere confirmación.
- **Abrir flujos de trabajo.** Explora los flujos guardados del perfil actual y ordénalos por carpeta. El filtro de flujos abiertos muestra los que ya están en pestañas de ComfyUI. Haz clic en una tarjeta para abrirla o ir a su pestaña. Los flujos sin vista previa reciben una portada generada que se conserva en caché.
- **Personalizar la barra lateral.** El tema y el idioma siguen los de ComfyUI de forma predeterminada. Puedes cambiarlos en los ajustes de Artius Browser, elegir un color de acento y los controles visibles. Asigna un atajo para abrir Artius Browser en los ajustes de teclado de ComfyUI.

</details>

## Instalación y primeros pasos

Busca **Timesaver Artius Browser** en ComfyUI Manager o sigue la [instalación manual](../README.md#install). Reinicia ComfyUI, recarga la página y abre **Browser** en la barra lateral. FFmpeg y ffprobe amplían los metadatos y permiten generar ondas y convertir archivos. Si el navegador puede decodificar el vídeo, también puedes guardar fotogramas sin FFmpeg.

## Si falta un archivo

Comprueba el escaneo automático, la carpeta activa y los filtros. Después, actualiza la lista de archivos. Si aparece un aviso de carpeta inaccesible, comprueba los permisos. Consulta el [diagnóstico](reference.md#diagnostics) si el problema se repite.
