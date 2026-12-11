# Artius Browser — Español

[Idiomas](README.md) · [Capturas de pantalla](../README.md#screenshots) · [Formatos y controles](reference.md)

Artius Browser se abre en la barra lateral de ComfyUI. Permite buscar imágenes, vídeos, audio, modelos 3D y flujos de trabajo guardados, comparar resultados y llevar archivos al gráfico o a la aplicación.

## Qué puedes hacer

- **Buscar archivos.** Explora las carpetas de entrada, salida y las adicionales en una lista plana o en árbol. Puedes incluir subcarpetas, ordenar por fecha de modificación y mostrar los nombres bajo las miniaturas. La búsqueda por nombre y texto también consulta los prompts y los nombres de los modelos. El escaneo automático incorpora los archivos de salida conocidos al terminar cada generación, aunque siga habiendo tareas en cola.
- **Comparar resultados.** Usa un divisor deslizante para dos imágenes o una cuadrícula para tres o cuatro. Con dos vídeos puedes elegir entre verlos en paralelo o con un divisor. Con tres o cuatro se usa la cuadrícula. La reproducción y el avance por fotogramas se sincronizan. Usa la rueda para acercar la imagen y arrastra con el botón central para desplazarla.
- **Previsualizar y guardar fotogramas.** Al pasar el puntero por un vídeo compatible, se reproduce sin sonido. Guarda el primer o el último fotograma desde el menú de la miniatura, o elige uno en el visor. El PNG se guarda en `Images/Extracted-Frames` dentro de la carpeta de salida. El audio tiene una vista de la forma de onda y los modelos 3D se abren en el visor de ComfyUI.
- **Consultar datos de generación.** El visor muestra primero los prompts positivo y negativo. Lee los metadatos de ComfyUI y de fuentes compatibles como AUTOMATIC1111. Cuando puede identificar la ruta ejecutada, muestra la semilla del muestreador principal y los modelos aplicados, incluidas las LoRA en orden con los pesos registrados. Puedes copiar los prompts, los parámetros o el flujo de trabajo incrustado si están disponibles.
- **Reutilizar y organizar archivos.** Arrastra archivos al gráfico o a un nodo compatible en Nodes 2.0, o a una entrada compatible en el modo aplicación. Añade favoritos desde la galería o el visor, descarga la selección, exporta prompts como texto o ZIP y copia las rutas completas. El envío a la papelera requiere confirmación.
- **Abrir flujos de trabajo.** Explora los flujos guardados del perfil actual y ordénalos por carpeta. El filtro de flujos abiertos muestra los que ya están en pestañas de ComfyUI. Haz clic en una tarjeta para abrirla o ir a su pestaña. Los flujos sin vista previa reciben una portada generada que se conserva en caché.
- **Personalizar la barra lateral.** El tema y el idioma siguen los de ComfyUI de forma predeterminada. Puedes cambiarlos en los ajustes de Artius Browser, elegir un color de acento y los controles visibles. Asigna un atajo para abrir Artius Browser en los ajustes de teclado de ComfyUI.

## Instalación y primeros pasos

Busca **Timesaver Artius Browser** en ComfyUI Manager o sigue la [instalación manual](../README.md#install). Reinicia ComfyUI, recarga la página y abre **Browser** en la barra lateral. FFmpeg y ffprobe amplían los metadatos y permiten generar ondas y convertir archivos. Si el navegador puede decodificar el vídeo, también puedes guardar fotogramas sin FFmpeg.

## Si falta un archivo

Comprueba el escaneo automático, la carpeta activa y los filtros. Después, actualiza la lista de archivos. Si aparece un aviso de carpeta inaccesible, comprueba los permisos. Consulta el [diagnóstico](reference.md#diagnostics) si el problema se repite.
