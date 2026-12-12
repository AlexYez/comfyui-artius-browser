# Artius Browser — Português (Brasil)

[Idiomas](README.md) · [Capturas de tela](../README.md#screenshots) · [Formatos e controles](reference.md)

O Artius Browser fica na barra lateral do ComfyUI. Encontre imagens, vídeos, áudios, modelos 3D e fluxos salvos, compare os resultados e volte a usar os arquivos no grafo ou no aplicativo.

## O que você pode fazer

| | Destaques |
| --- | --- |
| <img src="../img/features/native-comfyui.webp" width="230" alt="Barras laterais clara e escura ao lado de um grafo de nós"> | **Uma barra lateral nativa do ComfyUI**<br>• Por padrão, o painel acompanha o tema e o idioma do ComfyUI, inclusive quando você muda essas opções durante o uso.<br>• As cores e o formato dos controles vêm do tema ativo. A barra de ferramentas é compacta e pode mostrar só os controles que você usa. |
| <img src="../img/features/large-libraries.webp" width="230" alt="Galeria de miniaturas ligada a uma impressão digital e a um banco de dados"> | **Feito para bibliotecas grandes**<br>• Um catálogo local indexado usa hashes do conteúdo (BLAKE3 por padrão) e guarda as miniaturas em cache. A galeria carrega os resultados em páginas e renderiza apenas as linhas próximas à área visível.<br>• A varredura automática adiciona os arquivos de saída conhecidos ao fim de cada geração, enquanto o restante da fila continua. Busque nomes de arquivo, prompts e nomes de modelos. |
| <img src="../img/features/video-hover.webp" width="230" alt="O ponteiro ativa uma prévia de vídeo sem som na galeria"> | **Prévia de vídeo na própria galeria**<br>• Passe o ponteiro sobre um vídeo para reproduzir uma prévia sem som. Para formatos como ProRes MOV, o FFmpeg pode gerar uma cópia curta e guardá-la em cache. A miniatura fica visível até um quadro ficar pronto.<br>• Salve o primeiro ou o último quadro pelo menu da miniatura, ou qualquer quadro pelo visualizador, direto na biblioteca de saída. |
| <img src="../img/features/video-compare.webp" width="230" alt="Duas versões de cor da mesma cena com um divisor e uma linha do tempo em comum"> | **Compare vídeos quadro a quadro**<br>• Reproduza dois clipes **lado a lado** ou arraste o **divisor** para comparar as duas imagens sobrepostas. Compare três ou quatro clipes em uma grade.<br>• Reproduza, avance na linha do tempo e navegue quadro a quadro em sincronia. Amplie com a roda do mouse e arraste com o botão do meio para examinar a mesma área em cada clipe.<br>• Compare também imagens com um divisor ou em grade e veja os pixels em tamanho real. |
| <img src="../img/features/reuse-results.webp" width="230" alt="Um arquivo e seus metadados incorporados chegam à entrada de um nó"> | **Reutilize arquivos, prompts e fluxos de trabalho**<br>• Arraste arquivos para nós de carregamento nativos, para o grafo no Nodes 2.0 ou para entradas compatíveis no modo aplicativo.<br>• Veja no visualizador os prompts incorporados e os parâmetros disponíveis. A semente principal e as LoRAs aplicadas aparecem quando o grafo executado permite identificá-las. Você pode copiar o prompt ou o fluxo de trabalho incorporado.<br>• Abra fluxos salvos ou mude para abas que já estão abertas no ComfyUI. Fluxos sem prévia ganham uma capa gerada e guardada em cache. |

<details>
<summary>Mais detalhes sobre os recursos</summary>

- **Encontrar arquivos.** Navegue pelas pastas de entrada, saída e outras pastas em lista ou árvore. Inclua subpastas, ordene pela data de modificação e mostre os nomes abaixo das miniaturas. A busca por nome e texto também procura nos prompts e nos nomes dos modelos. A varredura automática encontra os arquivos de saída conhecidos ao fim de cada geração, enquanto a fila continua.
- **Comparar resultados.** Compare duas imagens com um divisor deslizante ou três ou quatro em uma grade. Dois vídeos podem ficar lado a lado ou usar o divisor. Três ou quatro ficam em uma grade. A reprodução e o avanço quadro a quadro são sincronizados. Use a roda do mouse para ampliar e arraste com o botão do meio para mover a vista.
- **Visualizar e salvar quadros.** Passe o ponteiro sobre um vídeo compatível para reproduzi-lo sem som. Salve o primeiro ou último quadro pelo menu da miniatura, ou escolha um quadro no visualizador. O PNG vai para `Images/Extracted-Frames` na pasta de saída. O áudio tem uma prévia da forma de onda e os modelos 3D abrem no visualizador do ComfyUI.
- **Consultar dados da geração.** Os prompts positivo e negativo aparecem primeiro. O visualizador lê metadados do ComfyUI e de fontes compatíveis, como AUTOMATIC1111. Quando identifica o caminho executado, mostra a semente do amostrador principal e os modelos aplicados, com as LoRAs na ordem de aplicação e as intensidades registradas. Copie os prompts, parâmetros ou o fluxo de trabalho incorporado quando estiverem disponíveis.
- **Reutilizar e organizar arquivos.** Arraste os arquivos para o grafo ou para nós compatíveis no Nodes 2.0, ou para entradas compatíveis no modo aplicativo. Adicione favoritos pela galeria ou pelo visualizador, baixe a seleção, exporte prompts como texto ou ZIP e copie caminhos completos. O envio para a lixeira exige confirmação.
- **Abrir fluxos de trabalho.** Navegue pelos fluxos salvos no perfil atual e ordene por pasta. O filtro de fluxos abertos mostra os que já estão em abas do ComfyUI. Clique para abrir um fluxo ou ir à aba dele. Se não houver prévia, o Artius gera uma capa e a guarda em cache.
- **Personalizar a barra lateral.** O tema e o idioma seguem o ComfyUI por padrão. Nas configurações do Artius Browser você pode mudar ambos, escolher a cor de destaque e definir quais controles aparecem. Atribua um atalho para abrir o navegador nas configurações de teclado do ComfyUI.

</details>

## Instalação e primeiros passos

Procure **Timesaver Artius Browser** no ComfyUI Manager ou siga a [instalação manual](../README.md#install). Reinicie o ComfyUI, recarregue a página e abra **Browser** na barra lateral. FFmpeg e ffprobe acrescentam metadados, formas de onda e conversão de arquivos. Se o navegador conseguir reproduzir o vídeo, também dá para salvar quadros sem FFmpeg.

## Se um arquivo não aparecer

Confira a varredura automática, a pasta selecionada e os filtros ativos, depois atualize a lista de arquivos. Se houver aviso de uma pasta inacessível, verifique as permissões. Consulte o [diagnóstico](reference.md#diagnostics) se o problema persistir.
