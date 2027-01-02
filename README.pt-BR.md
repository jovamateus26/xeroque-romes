# Xeróque Romes

[English](README.md) · **Português**

Investigador local: não dá "verdadeiro ou falso". Traça linhas, mostra o material que sustenta cada uma, e você conclui.

## O ciclo

1. **Entender:** pergunta, quem, onde, quando e os 2 ou 3 elementos centrais (com sinônimos e o idioma de origem).
2. **Buscar e ler:** web, notícias, vídeos e redes. A IA escolhe o que abrir e busca a origem. Redes, vídeos e sites que bloqueiam ficam como pista.
3. **Montar pontos:** o que tem relação com a pergunta vira uma pista, sem lado e sem rótulo de verdadeiro ou falso.
4. **Mural de investigação (tela cheia), com post-its, polaroides e fios:** arraste um ponto até outro para ligar; nasce uma dedução que usa só os pontos ligados. O sistema também sugere deduções (lilás). Clique num ponto para ver o cartão; num fio, para desfazer; numa dedução meio azul, meio branca, de novo, para trocar de leitura.
5. **Resumo do caso (painel ao lado do quadro):** muda com os pontos ligados ou desligados; o texto só é reescrito no botão.

Tudo fica no botão ☰ do quadro. Atalhos: Espaço (pistas), C (resumo), L (linha do tempo), M (material), R (relatório), F (ficha), E (entendimento), T (tarefas), D (decisões), F1 (ajuda), Esc (fechar). Para voltar à lista: ☰, Todos os casos.

Se o provedor de IA recusar (chave, cota, crédito ou modelo), o caso pausa e a tela mostra o motivo.

## Checagem das notícias

Cada informação mostra quantas fontes independentes a sustentam, como cada uma soube (com o trecho), contradições e uma sugestão de nota para o conteúdo (1 a 6). A nota da fonte (A a F) é sempre sua. Os perfis de investigação são seus: crie, edite, desative ou exclua em ☰, Perfis de investigação. As orientações do perfil escolhido acompanham os pedidos à IA (buscas, leitura e ligações). A ficha do caso (tecla F) registra perfil, finalidade e escopo. No quadro, o fio com selo ✓ verde é confirmado (A1, A2, B1 ou B2); sem selo, não é. Cada ponto tem um tipo e a data do fato; a tecla L abre a linha do tempo. Pontos podem ser relacionados entre si (parente, trabalha em, contradiz…), com fio rotulado: ganha ✓ quando você confirma. Em Configurações, cada provedor tem um limite de chamadas por minuto (os gratuitos começam em 30) e a fila espaça os pedidos. A tecla R gera o relatório do caso em HTML, com o SHA-256 do arquivo e de cada página coletada, e o pacote ZIP com os arquivos originais. A base está em [ESTUDO-INVESTIGACAO.md](ESTUDO-INVESTIGACAO.md). Os sinais da IA só são gerados com modelo na nuvem, em buscas feitas a partir desta versão.

NVIDIA: crie a chave em build.nvidia.com, salve em Configurações e escolha o modelo.

## Modelos

**Gemini (recomendado):** em Configurações, informe só a chave e escolha o modelo. Uma primeira camada usa cerca de 6 a 7 chamadas; sugerir deduções, 1 (automático após a primeira camada); cada ligação, 1; aprofundar uma linha, 2; reescrever o resumo, 1. Mover pontos não usa IA. No plano gratuito o Google usa o que é enviado.

**Local (Ollama):** `granite4:350m` não serve; `qwen3.5:0.8b` é fraco; `qwen3.5:2b` funciona, mas é lento. O fluxo novo com modelo local não foi testado.

## Subir

```bash
docker compose up -d --build
```

Abra http://127.0.0.1:3777. Precisa de Docker com Compose. Se o seu usuário não for o 1000 (`id -u`), crie um `.env` com `UID=` e `GID=`. Na primeira vez, o `ollama-init` baixa `granite4:350m` e `qwen3.5:0.8b` para `dados/modelos`.

Parar (sem apagar nada): `docker compose down`. Os containers voltam sozinhos depois de reiniciar o computador, a menos que você os tenha parado.

Modo de desenvolvimento, que recarrega ao salvar em `app/src`:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

## Onde fica cada coisa

| Caminho | O quê |
|---|---|
| `app/src/lib/pipeline.ts` | Passos da investigação e pedidos à IA |
| `app/src/lib/entendimento.ts` | Entendimento do pedido (parte em código) |
| `app/src/lib/linhas.ts` | Elementos centrais, balanço e origens independentes |
| `app/src/lib/quadro.ts` | Organização do quadro: tamanho por volume de material, lugar de cada papel e caminho dos fios |
| `app/src/app/componentes/rede.tsx` e `app/src/app/texturas/` | Quadro (SVG) e as texturas de cortiça, papel e moldura, geradas por código |
| `app/src/lib/peneira.ts` | Filtro de trechos e conferência de citações |
| `app/src/lib/captura.ts` | Busca (SearXNG) e captura de páginas |
| `app/src/lib/schema.sql` | Banco (PostgreSQL) |
| `app/src/worker/` | Filas: 2 trabalhos de rede e 1 de IA por vez |
| `app/src/app/` | Telas e API |
| `dados/` | Banco e modelos (não apague) |

O Redis guarda só a vez de cada tarefa. O estado fica no PostgreSQL, e o trabalhador reconstrói as filas ao iniciar.

## Desenvolvimento

```bash
cd app && npm ci && npm test && npm run typecheck
```

## Limites conhecidos

- Uma senha só, sem usuários separados e sem HTTPS: a porta só existe em `127.0.0.1`. Não exponha na rede.
- As chaves de API são cifradas no banco (a chave mestra fica no volume `segredo`) e nunca voltam à tela. **Os casos, páginas e pessoas não são cifrados**: use disco criptografado.
- Esqueceu a senha? `docker compose exec postgres psql -U xeroque -d xeroque -c "delete from config where chave='senha'; delete from sessoes"` e crie outra.
- Instagram, X, YouTube e afins não são abertos, então a publicação original costuma faltar: a tela avisa. Cole o texto em "Material coletado".
- A IA às vezes junta ou separa demais, e uma dedução pode ir além dos pontos ligados: confira os trechos.
- O quadro é feito para mouse; no celular não foi testado.
- "Origem independente" é contada por site e por quem o texto diz repetir; cópia sem citar a fonte conta em dobro.
- Os buscadores do SearXNG às vezes recusam (principalmente notícias em português).
- O motor "google cse" do SearXNG usa a chave de um site de terceiros e pode parar de funcionar.

## Pessoas e organizações

Quem é citado no caso aparece no quadro com um fio só, para o assunto em que mais aparece; clicar acende todos os pontos em que está. O principal fica no centro: o app escolhe pelo pedido e pelas menções (sem ninguém, usa o tema), e **Colocar no centro**, no cartão, troca. Aparecem pessoas em polaroides; empresas, órgãos públicos e imprensa em cartões com faixa colorida. No cartão: enviar foto, juntar nomes repetidos, trocar entre pessoa e organização ou ocultar. Não entra no resumo.

## Fotos e banco de pessoas

Numa fila própria, o app procura cada pessoa na Wikidata; a IA escolhe o homônimo certo pelo contexto e a foto do Wikimedia Commons entra sozinha, marcada com **?** para você conferir. Sem foto lá, a capa de uma notícia do caso cujo título traz o nome vira **sugestão**, com crédito e link: dar crédito não autoriza republicar, então use só para a sua pesquisa. Quem está sem foto é procurado de novo uma vez por dia. As fichas ficam num banco compartilhado entre os casos. Não há reconhecimento facial. Os nomes são enviados à Wikimedia e ao provedor de IA. `WIKIMEDIA_CONTATO` no `.env` (e-mail ou site) reduz as recusas por excesso de pedidos.

## Linhas e informações

- Cada ponto tem um pai só, o ponto de onde nasceu, e o quadro desenha só esse fio. Ao centro ligam apenas os assuntos criados pela IA; esse fio só organiza, não afirma ligação. As deduções ficam embaixo, ligadas às suas bases.
- **Linha** (nó grande) é um assunto, ou uma informação que você promoveu. Promover muda só o papel; dá para voltar.
- Depois da primeira camada, a IA agrupa as informações em assuntos numa chamada (com cache). O que não se encaixa vai para "A classificar".
- Linhas, inclusive as promovidas, aparecem sempre; só as informações abrem e fecham. **+N** abre o ramo (N conta o que está escondido) e **−** fecha. Fechado continua contando. **Desligar** um ponto tira do resumo ele e o ramo abaixo dele.
- Arrastar informação sobre linha muda o pai; linha sobre linha, ou informação sobre informação, cria uma dedução, sem mudar o pai.
- Sugestão antiga da IA que só junta pontos do mesmo assunto fica escondida e não conta.
- "Aprofundar", no cartão, é a única ação que faz busca nova. Os achados ficam sob o nó aprofundado, o ramo abre ao terminar, e o que já existia em outro ponto não é duplicado (o cartão avisa).
- Uma informação promovida vale como linha: os achados vão com ela, e voltam ao desfazer.

## Licença

[MIT](LICENSE)
