# Artius Browser — Español

[Guías por idioma](README.md) · [Página del proyecto](../README.md)

> [Funciones actuales](README.md#current-features) · [Changelog](../CHANGELOG.md)

> **Artius Browser** permite buscar, previsualizar y cargar imágenes, vídeos,
> audios, modelos 3D y flujos de trabajo desde la barra lateral de ComfyUI.

### ✨ Características principales

| | |
|---|---|
| 🖼️ **Imágenes** | Miniaturas cacheadas, extracción de `Prompt` + `Workflow` del PNG, lightbox con comparación wipe / 2×2 y zoom sincronizado |
| 🎬 **Vídeos** | Navegación cuadro a cuadro, info de códec / FPS / duración / audio, prompt + workflow incrustados, comparación sincronizada de 2-4 clips |
| 🎵 **Audio** | Previsualización de forma de onda, controles de transporte, layout de canales |
| 🎲 **3D** | Viewer 3D nativo de ComfyUI dentro del lightbox, miniaturas 3D capturadas |
| 📜 **Workflows** | Lee la carpeta de workflows nativa de ComfyUI, previews sidecar, drag-to-load |
| 🪟 **Dos pestañas** | `Assets` y `Workflows` con estado **independiente** (búsqueda, orden, vista, tamaño de preview, ancho del panel árbol) |
| 🔍 **Búsqueda** | Empieza por el nombre del archivo. **Nombre y texto** incluye los prompts y los nombres de modelos |
| 🚀 **Arrastrar y soltar** | Envía archivos a los nodos nativos `LoadImage`, `LoadVideo`, `LoadAudio` y `Load3D`, o a entradas compatibles en el modo Aplicación |
| 🗑️ **Papelera** | Pide confirmación antes de mover archivos a la papelera del sistema |
| 🔄 **Actualizar lista de archivos** | Detecta archivos nuevos. Si no puede leer alguna carpeta, muestra un aviso y conserva sus miniaturas existentes |
| 🏷️ **Etiqueta de versión + chip de actualización** | Muestra la versión instalada y enlaza al repositorio de GitHub si hay una actualización. |
| 🧲 **Arrastre de selección múltiple** | Arrastra toda la selección al canvas — un nodo nativo por asset, colocados automáticamente en cuadrícula |
| 📦 **Descargar selección** | Selecciona cualquier mezcla de imágenes, vídeos, audio y 3D y pulsa `Download Selected` — varios archivos llegan en un único ZIP, uno solo se descarga tal cual |
| 🔔 **Feedback de acciones** | Notificaciones cuando copiar / borrar / cargar / reescanear tiene éxito o falla — se acabaron los fallos silenciosos |
| 🌍 **Idioma y apariencia** | Siguen los ajustes de ComfyUI en tiempo real. Incluye los 14 idiomas y admite paletas personalizadas |
| ♿ **Cuadrícula accesible** | Semántica de listbox para lectores de pantalla con estado de selección, y anillo de foco de teclado |

### 📁 Formatos soportados

- 🖼️ Imágenes: `.png` · `.jpg` · `.jpeg` · `.webp` · `.avif` · `.tif` · `.tiff` · `.exr`
- 🎬 Vídeos: `.mp4` · `.mov` · `.webm` · `.prores` · `.mkv` · `.avi` · `.m4v`
- 🔁 Los formatos que el navegador no puede mostrar (ProRes, HEVC, AVI, MKV, EXR, TIFF) se ven en el visor mediante una copia que ffmpeg crea bajo demanda; el archivo original no se modifica
- 🎵 Audio: `.mp3` · `.wav` · `.flac` · `.opus` · `.ogg`
- 🎲 3D: `.glb` · `.obj`
- 📜 Workflows: `.json`

### 🚀 Instalación

#### Recomendado — vía Comfy Registry

…o busca **Timesaver Artius Browser** en **ComfyUI Manager**.

#### Instalación manual

```bash
git clone https://github.com/AlexYez/comfyui-artius-browser \
  ComfyUI/custom_nodes/comfyui-artius-browser
pip install -r ComfyUI/custom_nodes/comfyui-artius-browser/requirements.txt
```

Luego **reinicia ComfyUI** y haz un **hard refresh** del navegador con `Ctrl+F5`.

> 💡 **FFmpeg** (`ffmpeg` + `ffprobe`) genera los metadatos de vídeo/audio y las formas de onda — opcional (ComfyUI arranca igual sin él), pero recomendado:
>
> - **Windows:** `winget install ffmpeg` (o `choco install ffmpeg`)
> - **macOS:** `brew install ffmpeg`
> - **Linux:** `sudo apt install ffmpeg`
>
> Reinicia ComfyUI tras instalarlo y comprueba con `ffmpeg -version`.

### ⌨️ Teclado y botones de tarjeta

En los ajustes de atajos de ComfyUI, asigna una combinación a **Abrir Artius Browser** para abrir la barra lateral desde el lienzo.

Elige **Fecha de modificación** para ordenar por la última escritura del archivo, o activa **Mostrar nombres de archivo** para verlos debajo de las miniaturas. En una barra lateral estrecha, estas opciones están en el menú **Vista**. En la vista de árbol, al seleccionar una carpeta o raíz, **Incluir subcarpetas** controla si sus descendientes se incluyen en la lista.

#### Teclado — cuadrícula de assets

| Tecla | Acción |
|:---:|---|
| <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> | Mover la selección |
| <kbd>Enter</kbd> | Abrir el lightbox *(o cargar el workflow en la pestaña `Workflows`)* |

#### Teclado — lightbox

| Tecla | Acción |
|:---:|---|
| <kbd>Esc</kbd> | Cerrar |
| <kbd>←</kbd> <kbd>→</kbd> | Asset anterior / siguiente *(avanza fotogramas en modo comparación de vídeo)* |
| <kbd>↑</kbd> <kbd>↓</kbd> | Avanzar un fotograma de vídeo |
| <kbd>Home</kbd> <kbd>End</kbd> | Primer / último fotograma del vídeo (en comparación, el de cada clip); el bucle está desactivado por defecto |
| <kbd>Delete</kbd> | Abrir la confirmación para mover el archivo a la papelera |

#### Botones de la tarjeta

> Son **botones en la tarjeta** (aparecen al pasar el cursor), no teclas.

| Botón | Acción |
|:---:|---|
| Hojas con texto | Copiar prompt |
| Nodos conectados | Copiar el flujo de trabajo si está incrustado en el archivo |
| Estrella | Añadir a favoritos o quitar de favoritos. También está en el visor de un solo archivo |
| Flecha de descarga | Descargar |
| Papelera | Enviar a la papelera *(solo donde el root permite borrado)* |

#### Botones de la tarjeta de workflow

| Botón | Acción |
|:---:|---|
| Flecha de apertura | Cargar workflow en ComfyUI |
| Flecha de descarga | Descargar JSON del workflow |
| Papelera | Enviar a la papelera workflow + previews sidecar coincidentes |

Un clic abre el workflow o activa su pestaña en ComfyUI. **Abiertos** filtra los workflows abiertos y **Categoría** ordena por carpetas y subcarpetas. Si no hay una vista previa propia, el navegador genera una portada.

### 🎯 Integración nativa con ComfyUI

Este pack no reinventa los loaders — redirige el drag-and-drop a los nodos nativos:

| Tipo de asset | Nodo nativo |
|---|---|
| Imagen | `LoadImage` |
| Vídeo | `LoadVideo` |
| Audio | `LoadAudio` |
| 3D | `Load 3D & Animation` / `Load3D` |
| Workflow | Loader nativo de workflows del frontend |

Los archivos 3D se preparan automáticamente en el almacenamiento de input de ComfyUI para que los nodos 3D nativos los vean exactamente como archivos seleccionados desde la UI del nodo. La pestaña `Workflows` lee `workflows` ([userdata](README.md#current-features)) directamente.

Si otro pack instalado publica un loader mejor, éste gana: un vídeo soltado en el canvas se convierte en un nodo **TS Video Loader** (de `comfyui-timesaver`) que lee el archivo donde ya está, en lugar de copiarlo a `input/`. Sin ese pack, se crea el nodo nativo exactamente como arriba.

### 🔬 Recorrido por el lightbox

<details>
<summary><strong>🖼️ Imágenes</strong></summary>

- Zoom con rueda del ratón, paneo con botón izquierdo/medio
- Comparación **wipe** de 2 imágenes con slider izquierda-derecha
- Comparación **grid 2×2** de 4 imágenes
- Paneles separados para `Prompt` y `Negative Prompt`
- `Copy Workflow` en un clic cuando el PNG lo lleva
- Abrir en nueva pestaña, mostrar en la carpeta, descargar, borrar

</details>

<details>
<summary><strong>🎬 Vídeos</strong></summary>

- Reproducción inline con visualización del cuadro actual
- ⬅️ / ➡️ navegación cuadro a cuadro
- Códec, FPS, duración, bitrate, formato, info de pista de audio
- Comparación sincronizada de 2, 3 o 4 vídeos seleccionados con un transporte compartido (botón **Compare**)

</details>

<details>
<summary><strong>🎵 Audio</strong></summary>

- Previsualización de forma de onda
- Controles de reproducción
- Duración · bitrate · códec · layout de canales

</details>

<details>
<summary><strong>🎲 3D</strong></summary>

- Viewer 3D nativo de ComfyUI dentro del lightbox
- Información técnica del modelo en la barra lateral
- Sin sustitutos de texturas falsas — es el modelo real

</details>

### 🧠 Reglas de metadatos PNG

- **Prompt** se lee **solo** del campo `Prompt` del PNG
- **Workflow** se lee **solo** del campo `Workflow` del PNG
- Los prompts positivos y negativos se separan antes de mostrarse
- Si positivo y negativo son idénticos, solo se muestra el positivo
- El **seed** se lee del campo `Prompt` del PNG y se muestra en el lightbox (copiable)

### 🛡️ Compatibilidad y seguridad

- El acceso al graph para drag-and-drop pasa por un adaptador delgado de Comfy — se prefieren las APIs actuales del canvas, los caminos legacy de `LiteGraph` quedan aislados.
- La búsqueda de assets se centra en el nombre del archivo. Parámetros de query `metadata` no soportados devuelven `400 Bad Request` en vez de fallar silenciosamente.
- La paginación del listado de assets es **keyset-based** (`after_sort` + `after_id`); las páginas profundas son O(1) sin importar el tamaño de la biblioteca.
- Las imágenes companion (sidecars PNG cuyo stem coincide con un asset hermano de vídeo / audio / 3D) se ocultan mediante un flag almacenado, no mediante subquery en tiempo de consulta.
- Los listeners del frontend se desmontan explícitamente al cerrar el stage / detener el worker.

### ⚡ Notas de rendimiento

- Búsqueda solo por nombre · metadatos compactos · caché de previews compacto
- Grid virtualizado · paginación keyset · caché stale-while-revalidate *(LRU 10, TTL 30 s)* para re-toggles instantáneos de filtro / orden
- Navegación de workflows solo en frontend · miniaturas 3D generadas en frontend y persistidas en disco
- `ffprobe` + `ffmpeg` corren **en paralelo por asset** (un único par Popen)
- FFmpeg / ffprobe: Worker pools por defecto `max(1, min(4, cpu_count() // 2))` — ajustable en `config.json`
- Póster de vídeo: ffmpeg pre-downscale el cuadro capturado para que PIL solo termine con LANCZOS una imagen pequeña
- Previews WebP se escriben con `method=0` (más rápido, visualmente idéntico en tamaño thumbnail)
- Las URLs de preview llevan el `mtime` del archivo cacheado como cache-buster — no hace falta hard refresh tras Rebuild Cache
- Aceleradores opcionales:
  - `Pillow-SIMD` — implementación opcional compatible con Pillow; la velocidad depende del trabajo.
  - 🚀 `blake3` — ya en `requirements.txt`, evita el fallback más lento `blake2b`

### 🆘 Solución de problemas

<details>
<summary><strong>Algunas previews se ven desactualizadas</strong></summary>

Pulsa **Rebuild Cache**. Las URLs de preview invalidan la caché del navegador automáticamente vía un token `mtime`, así que normalmente no hace falta hard refresh. Si sigue mal, reinicia ComfyUI y `Ctrl+F5`.

</details>

<details>
<summary><strong>Faltan metadatos de vídeo o audio</strong></summary>

Probablemente no tienes `ffmpeg` / `ffprobe` en `PATH`. Instálalos y reinicia.

</details>

<details>
<summary><strong>Quiero un reset completo</strong></summary>

Usa Rebuild Cache para regenerar el índice y las vistas previas. Para un reinicio completo y sus pérdidas de datos, consulta [reset policy](README.md#сброс-индекса-и-полный-сброс).

</details>

### 🗂️ Layout en runtime

```
ComfyUI/output/.ts_artius_browser/
├── db.sqlite          # índice de assets
├── config.json        # ajustes de UI + herramientas
└── cache/
    ├── thumbnails/
    ├── video_frames/
    ├── waveforms/
    └── placeholders/
```

### 📋 Changelog

Consulta [CHANGELOG.md](../CHANGELOG.md). Formato: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
