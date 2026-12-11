# Artius Browser — Português (Brasil)

[Idiomas](README.md) · [Capturas de tela](../README.md#screenshots) · [Formatos e controles](reference.md)

O Artius Browser fica na barra lateral do ComfyUI. Encontre imagens, vídeos, áudios, modelos 3D e fluxos salvos, compare os resultados e volte a usar os arquivos no grafo ou no aplicativo.

## O que você pode fazer

- **Encontrar arquivos.** Navegue pelas pastas de entrada, saída e outras pastas em lista ou árvore. Inclua subpastas, ordene pela data de modificação e mostre os nomes abaixo das miniaturas. A busca por nome e texto também procura nos prompts e nos nomes dos modelos. A varredura automática encontra os arquivos de saída conhecidos ao fim de cada geração, enquanto a fila continua.
- **Comparar resultados.** Compare duas imagens com um divisor deslizante ou três ou quatro em uma grade. Dois vídeos podem ficar lado a lado ou usar o divisor. Três ou quatro ficam em uma grade. A reprodução e o avanço quadro a quadro são sincronizados. Use a roda do mouse para ampliar e arraste com o botão do meio para mover a vista.
- **Visualizar e salvar quadros.** Passe o ponteiro sobre um vídeo compatível para reproduzi-lo sem som. Salve o primeiro ou último quadro pelo menu da miniatura, ou escolha um quadro no visualizador. O PNG vai para `Images/Extracted-Frames` na pasta de saída. O áudio tem uma prévia da forma de onda e os modelos 3D abrem no visualizador do ComfyUI.
- **Consultar dados da geração.** Os prompts positivo e negativo aparecem primeiro. O visualizador lê metadados do ComfyUI e de fontes compatíveis, como AUTOMATIC1111. Quando identifica o caminho executado, mostra a semente do amostrador principal e os modelos aplicados, com as LoRAs na ordem de aplicação e as intensidades registradas. Copie os prompts, parâmetros ou o fluxo de trabalho incorporado quando estiverem disponíveis.
- **Reutilizar e organizar arquivos.** Arraste os arquivos para o grafo ou para nós compatíveis no Nodes 2.0, ou para entradas compatíveis no modo aplicativo. Adicione favoritos pela galeria ou pelo visualizador, baixe a seleção, exporte prompts como texto ou ZIP e copie caminhos completos. O envio para a lixeira exige confirmação.
- **Abrir fluxos de trabalho.** Navegue pelos fluxos salvos no perfil atual e ordene por pasta. O filtro de fluxos abertos mostra os que já estão em abas do ComfyUI. Clique para abrir um fluxo ou ir à aba dele. Se não houver prévia, o Artius gera uma capa e a guarda em cache.
- **Personalizar a barra lateral.** O tema e o idioma seguem o ComfyUI por padrão. Nas configurações do Artius Browser você pode mudar ambos, escolher a cor de destaque e definir quais controles aparecem. Atribua um atalho para abrir o navegador nas configurações de teclado do ComfyUI.

## Instalação e primeiros passos

Procure **Timesaver Artius Browser** no ComfyUI Manager ou siga a [instalação manual](../README.md#install). Reinicie o ComfyUI, recarregue a página e abra **Browser** na barra lateral. FFmpeg e ffprobe acrescentam metadados, formas de onda e conversão de arquivos. Se o navegador conseguir reproduzir o vídeo, também dá para salvar quadros sem FFmpeg.

## Se um arquivo não aparecer

Confira a varredura automática, a pasta selecionada e os filtros ativos, depois atualize a lista de arquivos. Se houver aviso de uma pasta inacessível, verifique as permissões. Consulte o [diagnóstico](reference.md#diagnostics) se o problema persistir.
