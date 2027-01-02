# Xeróque Romes — Estudo de base: normas e boas práticas de investigação

Data do levantamento: 01/01/2027. Não é parecer jurídico. Nada no app foi alterado.

**Selo de conferência**, usado em todo o texto:

- ✅ lido no texto oficial ou no próprio documento
- 🔎 visto só em busca ou fonte secundária: conferir antes de citar
- 🧠 conhecimento geral, sem conferência nesta rodada
- 💡 proposta nossa, não é norma

---

## 1. Conclusões principais

1. **A ferramenta não produz prova.** Ela organiza informação, registra de onde veio e ajuda a raciocinar. Prova depende de coleta legal, perícia e processo.
2. **Há um núcleo comum** a polícia, inteligência, perícia e OSINT: finalidade definida, legalidade, registro de origem, integridade, separação entre fonte e conteúdo, separação entre fato e inferência, linhas alternativas e revisão humana.
3. **Não existe um padrão único** para desenhar quadro de vínculos. Há convenções de análise criminal (UNODC), que podemos adotar.
4. **O que cada usuário pode fazer é diferente.** O app precisa saber o perfil e a finalidade do caso.
5. **Para uso profissional, hoje o impedimento é o tratamento dos dados**, mais que o quadro: sem login, chave sem criptografia, Gemini gratuito aproveita o que é enviado.

---

## 2. Quem usa e o que a lei permite

| Perfil | Base principal | Pode | Não pode / atenção |
|---|---|---|---|
| Curioso / cidadão | CF, LGPD, Código Penal | Reunir informação pública e estudar um tema | Expor, acusar ou perseguir pessoas. A isenção da LGPD (art. 4º, I) vale só para fim particular e não econômico ✅ |
| Detetive particular | Lei 13.432/2017 ✅ | Coletar dados de natureza **não criminal**, de interesse privado do contratante | Ver 2.1 |
| Advogado (investigação defensiva) | Provimento 188/2018 CFOAB ✅ | Diligências para a defesa, com detetives, peritos e técnicos como colaboradores | Respeitar sigilo, privacidade e reserva de jurisdição |
| Agente público | CPP, Lei 12.830/2013 ✅, Portaria MJSP 961/2025 ✅ | Investigação formal | Ferramenta não homologada, em nuvem de terceiro, não é lugar para dado sigiloso 💡 |

### 2.1 Detetive particular (Lei 13.432/2017) ✅

- Art. 5º: pode colaborar com inquérito em curso com autorização expressa do contratante; o delegado pode aceitar ou recusar.
- Arts. 7º e 8º: serviço registrado por escrito, com partes, prazo, natureza, dados fornecidos, local e honorários.
- Art. 9º: ao final, **relatório circunstanciado** com (I) procedimentos técnicos adotados, (II) conclusão e, se for o caso, providências legais, (III) data, identificação completa e assinatura.
- Art. 10: vedado aceitar serviço criminoso ou discriminatório, participar diretamente de diligências policiais, divulgar meios e resultados (salvo em defesa própria) e usar os dados contra o contratante.
- Art. 11: sigilo da fonte; respeito à intimidade, privacidade, honra e imagem; guarda dos documentos.

### 2.2 Outros marcos ✅

- **Lei 12.830/2013, art. 2º:** a investigação criminal pelo delegado apura circunstâncias, materialidade e autoria. O indiciamento é privativo dele.
- **Provimento 188/2018:** o advogado pode colher depoimentos, pedir dados, encomendar laudos e reconstituições. Não há dever de comunicar os fatos à autoridade (art. 6º).

---

## 3. Prova e cadeia de custódia (CPP) ✅

- **Art. 155:** o juiz não pode decidir só com elementos da investigação, salvo provas cautelares, não repetíveis e antecipadas.
- **Art. 157:** prova ilícita é inadmissível, e a derivada dela também, salvo sem nexo ou com fonte independente.
- **Art. 239:** *indício* é circunstância conhecida e provada que permite, por indução, concluir por outra.
- **Art. 158-A:** cadeia de custódia documenta a história cronológica do vestígio, do reconhecimento ao descarte.
- **Art. 158-B, dez etapas:** reconhecimento, isolamento, fixação, coleta, acondicionamento, transporte, recebimento, processamento, armazenamento, descarte.
- **Arts. 158-C a 158-F:** coleta preferencialmente por perito oficial; lacres numerados; central de custódia; registro de todo acesso e ação.

**Prova digital** 🔎: há decisões do STJ afastando prints sem extração técnica, hash e documentação (citados: HC 1.036.370 e AgRg no HC 828.054/RN) e decisões que aceitam prints sem sinal de adulteração (AgRg no AREsp 2.967.267/SC). Não é regra única. Conferir os acórdãos no STJ.

**Normas técnicas** 🔎 (pagas, não lidas): ABNT NBR ISO/IEC 27037 (identificar, coletar, adquirir, preservar), 27041, 27042 (análise e interpretação), 27043 (processo de investigação); ISO 21043 (ciências forenses); NIST SP 800-86 (coleta, exame, análise, relato).

---

## 4. Proteção de dados e uso de IA

### 4.1 LGPD ✅

- Art. 4º, III: não se aplica ao tratamento **exclusivo** para segurança pública, defesa ou investigação e repressão de infrações penais. O §1º remete a lei específica; o §2º restringe o uso por ente privado.
- Portanto o detetive particular e o curioso com fim econômico tendem a estar **sujeitos à LGPD** 💡 (interpretação nossa).
- Art. 6º, princípios: finalidade, adequação, necessidade, livre acesso, qualidade, transparência, segurança, prevenção, não discriminação, responsabilização.
- Arts. 7º e 11: exigem base legal; dado sensível tem regra mais estrita. Dado público continua sendo dado pessoal.

### 4.2 Portaria MJSP 961/2025 ✅

Vale para órgãos federais, e para estados e municípios em projetos com fundos nacionais. É a melhor referência oficial para uma ferramenta como a nossa:

- Uso limitado ao necessário; vedado o uso indiscriminado, sem objetivo declarado (art. 5º).
- Preservar cadeia de custódia e permitir auditoria (art. 3º).
- IA proporcional; com risco a direitos, o agente **revisa o resultado da inferência** (art. 10).
- Controle de acesso, perfis e auditorias periódicas (art. 12).
- Log de todo acesso: usuário, CPF, IP, data e hora, operação e histórico de consultas (art. 13).
- Dados sigilosos só com decisão judicial; descartar dados de terceiros irrelevantes (art. 7º).

### 4.3 Referências externas 🔎

- AI Act (UE): proíbe prever que alguém cometerá crime só por perfilamento ou traços de personalidade; classifica como alto risco IA usada para avaliar confiabilidade de provas ou perfilar pessoas em investigação.
- Resolução CNJ 615/2025: IA no Judiciário com supervisão humana.

---

## 5. Metodologia

### 5.1 Ciclo de trabalho 💡 (síntese de inteligência, Berkeley e CPP)

1. **Abrir o caso:** quem pede, finalidade, base legal, escopo e o que fica fora.
2. **Planejar:** perguntas a responder, hipóteses, fontes prováveis.
3. **Coletar:** só por meio lícito, registrando cada item.
4. **Preservar:** original intacto, hash, data e hora; trabalhar sobre cópia.
5. **Avaliar:** nota da fonte e nota do conteúdo, separadas.
6. **Analisar:** vínculos, linha do tempo, hipóteses concorrentes, lacunas.
7. **Relatar:** o que se sabe, o que se infere, o que falta, com que segurança.
8. **Encerrar:** guardar ou descartar conforme o prazo definido.

### 5.2 Perguntas do caso: heptâmetro 🔎

O quê? Quem? Quando? Onde? Como? Por quê? Com que meios? Pergunta sem resposta é lacuna a mostrar. A revista da Polícia Federal e material da Acadepol usam esse esquema.

### 5.3 Linhas a favor e contra

- Reino Unido, Código de Prática do CPIA, §3.5 ✅: o investigador segue **todas as linhas razoáveis, apontem para o suspeito ou para longe dele**.
- **Análise de Hipóteses Concorrentes** (CIA, Tradecraft Primer) ✅: listar todas as hipóteses razoáveis; listar as evidências; montar matriz evidência × hipótese (consistente, inconsistente, neutra); **tentar derrubar** em vez de confirmar; ver o quanto o resultado depende de poucos itens; perguntar que evidência deveria existir e não aparece; relatar também as hipóteses fracas.
- **Checagem de premissas** (mesmo manual) ✅: listar o que está sendo dado como certo sem ter sido verificado.

### 5.4 Graus de certeza e tipos de documento ✅

A Doutrina Nacional de Inteligência **Penitenciária** (publicada abertamente pelo MJ) usa quatro estados da mente diante da verdade: **certeza, opinião** (com indicador de probabilidade), **dúvida** (razões iguais a favor e contra) e **ignorância**. E separa o que se escreve em quatro tipos:

| Tipo | Trata de | Expressa |
|---|---|---|
| Informe | fato passado ou presente, por juízo | certeza, opinião ou dúvida |
| Informação | fato passado ou presente, por raciocínio | certeza |
| Apreciação | fato passado ou presente, por raciocínio | opinião |
| Estimativa | evolução futura | opinião |

Para o app 💡: o relatório diz de que tipo é cada afirmação. Nenhuma conclusão sai como "certeza" por conta da IA.

### 5.5 Entrevistas 🔎

Princípios de Méndez (2021) e Manual da ONU sobre entrevista investigativa (2024): entrevista não coercitiva, baseada em ciência, lei e ética. Serve de roteiro para registrar depoimentos.

---

## 6. Coleta em fonte aberta: Protocolo de Berkeley ✅

Referência da ONU e da UC Berkeley (HR/PUB/20/2), lido na versão publicada por Berkeley, por meio de leitor automático; os números são os parágrafos.

| Etapa | O que o protocolo pede | Como vira regra no app 💡 |
|---|---|---|
| Consulta (141–146) | Busca estruturada: registrar pergunta, fatos, **premissas e desconhecidos**, termos em todos os idiomas relevantes; registrar ferramentas e versões; combater viés | Guardar consultas por caso; gerar consultas nos dois sentidos |
| Avaliação preliminar (147–152) | Avaliar **antes** de coletar; anotar por que é relevante; procurar a origem; coletar já se houver risco de sumir | Filtro com motivo registrado |
| Coleta (153–156) | URL, HTML, imagem da página inteira com data e hora, mídias, metadados, contexto, dados da coleta e **hash**. Os três primeiros são o mínimo para tribunal | Falta a imagem da página e parte dos metadados |
| Preservação (157–175) | Original intocado, trabalhar em cópia, registrar toda mudança, 3 cópias em 2 tipos de mídia, uma fora, conferir hash | Conferência de hash e cópia de segurança |
| Verificação (176–194) | Três exames: **fonte** (atribuição, procedência, credibilidade, independência, especificidade, proximidade no tempo), **arquivo** (alteração, metadados, EXIF, código) e **conteúdo** (reportagem circular, descontextualização, lugar, data, coerência, corroboração) | Lista de checagem por item (6.1) |
| Análise (195–207) | Analisar cópias; documentar o processamento; atenção a viés de algoritmo | Quadro, linha do tempo, vínculos |
| Relato (208–210) | Objetivos, método, atividades, dados e fontes, **lacunas e incertezas**, resultados; incluir o que favorece o investigado; revisão por outra pessoa | Modelo de relatório (seção 8) |

Regras nossas 💡: não invadir, não usar conta falsa, não contornar bloqueio de acesso, não usar dado vazado. Página bloqueada vira pista para coleta manual.

### 6.1 Checagem automática de uma notícia 💡

| Sinal | Quem faz | Efeito |
|---|---|---|
| Mesmo texto ou mesma origem em vários sites | código | conta como uma fonte (reportagem circular) |
| Primeira publicação encontrada e data | código | marca procedência |
| Autor identificado ou anônimo | código | sinal sobre a fonte |
| Data antiga recirculando | código | alerta |
| Como a fonte sabe: viu, ouviu e confirmou, ouviu, não se sabe | IA principal, com trecho citado | sugere a nota do conteúdo |
| Atribuição ("segundo fulano") | IA principal | registra quem produziu e quem retransmitiu |
| Contradição com o que o caso já tem | IA principal, citando os dois trechos | alerta de compatibilidade |

## 7. Classificação das informações

### 7.1 Técnica de Avaliação de Dados (TAD) ✅

Fonte: artigo da Revista Brasileira de Inteligência (ABIN, n. 18, 2023) e doutrina penitenciária do MJ. **Fonte e conteúdo são julgados em separado.**

| Julga | Critério | Pergunta |
|---|---|---|
| Fonte | Autenticidade | Veio mesmo de quem parece, ou de um intermediário? |
| Fonte | Confiança | Antecedentes, colaboração anterior, motivação |
| Fonte | Competência | Tinha capacidade e posição para saber aquilo? |
| Conteúdo | Coerência | Há contradição interna ou de cronologia? |
| Conteúdo | Compatibilidade | Combina com o que já se sabe? É factível? |
| Conteúdo | Semelhança | Outra fonte diferente reforça? |

### 7.2 Escala adotada

A inteligência militar brasileira usa este código, igual em formato ao *Admiralty Code* da OTAN ✅ (citado no artigo da ABIN, Quadro 2):

| Fonte | Idoneidade | | Conteúdo | Veracidade |
|---|---|---|---|---|
| A | Inteiramente idônea | | 1 | Confirmado por outras fontes |
| B | Normalmente idônea | | 2 | Provavelmente verdadeiro |
| C | Regularmente idônea | | 3 | Possivelmente verdadeiro |
| D | Normalmente inidônea | | 4 | Duvidoso |
| E | Inidônea | | 5 | Improvável |
| F | A idoneidade não pode ser avaliada | | 6 | A veracidade não pode ser avaliada |

Como aplicar no app 💡:

- Todo item nasce **F6**. O código pode sugerir; quem dá a nota é o usuário.
- Dez sites copiando a mesma origem contam como **uma** fonte. O artigo alerta que confirmação por rumor ou redundância não é confirmação ✅.
- Separar quem **produziu** o dado de quem só **retransmitiu** ✅.
- Em imagem, áudio e vídeo, conferir tempo, lugar e metadados ✅.
- A nota mede o material, não diz "verdadeiro" ou "falso" no lugar do usuário.
- Não há padrão único entre órgãos ✅: o relatório deve trazer a legenda da escala.

Outros sistemas: UNODC usa 4x4 (fonte A, B, C, X; conteúdo 1 a 4, em que o ouvir dizer vale menos) ou 6x6, equivalente ao acima ✅.

### 7.2.1 Escala britânica 3x5x2 ✅

Lida em dois documentos abertos que reproduzem a orientação do College of Policing (o site dele recusou a leitura).

| Fonte (3) | Conteúdo: como a fonte sabe (5) | Difusão (2) |
|---|---|---|
| 1 Confiável: competente **e** com histórico confiável | A Sabe diretamente (viu, presenciou) | P Compartilhamento lícito permitido |
| 2 Não testada: nunca informou antes, ou não comprovado | B Indireto, mas corroborado | C Permitido com condições |
| 3 Não confiável: há motivo razoável de dúvida, que se registra | C Indireto | |
| | D Não se sabe (ex.: anônimo) | |
| | E Suspeita de falso, com justificativa registrada | |

Uso no app 💡: é a melhor base para a automação, porque a pergunta "como a fonte sabe?" se responde lendo o texto. Regras:

- A nota exibida continua sendo A–F / 1–6. A 3x5x2 entra como **sinal**, escrito em palavras ("viu", "ouviu de outro"), para as letras das duas escalas não se confundirem.
- Fonte nova começa como **não testada**. Nenhum veículo é marcado como confiável ou não confiável pela IA.
- A IA **sugere**, mostra o trecho que justifica, e você aceita ou muda.

### 7.3 Natureza de cada item 💡

- **Fato observado:** está no material capturado.
- **Alegação:** alguém disse. Registrar quem e o trecho.
- **Inferência:** nasce de ligar itens. Mostrar as premissas.
- **Hipótese:** explicação a testar.
- **Lacuna:** pergunta sem resposta.

---

## 8. Padrão do quadro

Manter o visual e a árvore que você aprovou. O padrão entra como camada de informação.

**Centro** 💡 (02/01/2027): a pessoa, organização ou tema principal no meio, os assuntos saindo dos dois lados e as deduções embaixo. O fio do centro só organiza, sem rótulo: o centro pode ser a vítima. Cada pessoa tem um fio só; as outras menções acendem ao clicar. A conclusão virou o resumo, num painel ao lado.

**Organização** 💡 (02/01/2027): os assuntos com mais material ficam maiores e mais perto do centro; detalhes, pessoas e organizações ficam menores. O tamanho conta informações e fontes independentes, **não** diz que algo é verdade. O fio é mais grosso perto do centro e tem a cor do assunto em todo o ramo; nenhum papel cobre outro. O quadro se organiza sozinho, com os fios curtos, até você arrastar algo; aí tudo fica guardado onde está, só o que é novo procura lugar perto do pai, e o botão **Organizar tudo** refaz (com desfazer). Clicar acende o caminho até o centro. O cálculo está em `app/src/lib/quadro.ts`, com testes.

**Tipos de ponto** 💡: pessoa, organização, local, evento, documento, objeto ou veículo, conta ou contato digital, alegação, hipótese.

**Convenção de linha** ✅ (manual da UNODC): **contínua** para vínculo confirmado, **tracejada** para suspeito. Confirmado é o avaliado como **A1, A2, B1 ou B2**; qualquer outra nota é não confirmado. No quadro (02/01/2027, decisão sua 💡) todo fio é barbante inteiro e o **confirmado leva um selo ✓ verde**; sem selo, é não confirmado. A regra das notas é a mesma, só o sinal é diferente do manual.

**Inferência** ✅ (mesmo manual): parte das **premissas** e só depois chega à conclusão, nunca o contrário. A dedução no quadro deve sempre mostrar as premissas.

**Cada fio deve dizer** 💡: o tipo de relação (parente de, trabalha em, esteve em, disse, contradiz), desde quando, e o que sustenta.

**Cada ponto deve mostrar** 💡: ícone do tipo, nota (ex.: B2), quantidade de fontes independentes e data do fato.

**Visões complementares** 💡, sobre os mesmos dados:

1. Quadro de vínculos (atual).
2. Linha do tempo: data do fato, diferente da data da coleta.
3. Matriz de hipóteses (seção 5.3). É opcional e separada, porque você pediu o quadro sem lados.
4. Lista de fontes e custódia.
5. Relatório.

**Modelo de relatório** 💡 (cobre o art. 9º da Lei 13.432): identificação e finalidade; escopo e limites; métodos e ferramentas, incluindo a IA usada; fatos; alegações; inferências e hipóteses, com grau de segurança em palavras; lacunas; anexos com URL, data e hash; data, responsável e assinatura.

Linguagem de incerteza: usar palavras, nunca porcentagem calculada pela IA. A ICD 203 (EUA) ✅ pede nove padrões: descrever a qualidade das fontes; explicar a incerteza; separar informação, premissa e julgamento; analisar alternativas; mostrar relevância; argumentar com clareza; explicar o que mudou; julgar com precisão; usar recurso visual quando ajuda. Os termos de probabilidade dela, como referência para o usuário (não misturar com "grau de confiança" na mesma frase):

| Quase nenhuma chance | Muito improvável | Improvável | Chances iguais | Provável | Muito provável | Quase certo |
|---|---|---|---|---|---|---|
| 1–5% | 5–20% | 20–45% | 45–55% | 55–80% | 80–95% | 95–99% |

---

## 9. Como isso guia a IA 💡

O modelo principal (Gemini ou um da NVIDIA) faz as inferências. O código faz o que é verificável e limita o que a IA pode afirmar.

Instruções fixas para o modelo:

1. Usar só o material do caso e citar o trecho de cada afirmação.
2. Separar fato observado, alegação, inferência e hipótese.
3. Em toda inferência, listar primeiro as premissas.
4. Procurar também o que contraria; apontar o que falta.
5. Dizer quem afirma e como essa pessoa sabe.
6. Não dar "certeza", não acusar, não julgar caráter, não atribuir identidade por rosto.
7. "Não determinado" é resposta válida.

O código confere depois: a citação existe no texto capturado? As premissas apontam para pontos do caso? Se não, a sugestão é descartada.

**Chaves gratuitas.** O app já tem o tipo de provedor genérico compatível com OpenAI, onde a NVIDIA deve encaixar (não testado; nem todo modelo aceita o formato de resposta que o app pede). Ele já espera e repete quando o limite estoura. O limite de 40 por minuto vem de relatos no fórum, e os termos de teste da NVIDIA, citados lá, restringem a avaliação (não produção) e permitem usar o que é enviado 🔎. Gemini gratuito também usa os dados. **Para caso real, com nome de pessoas: chave paga com contrato de não uso, ou modelo local.**

## 10. Glossário 💡 (redação nossa, com base nas fontes acima)

| Termo | Significado |
|---|---|
| Alegação | Algo que alguém afirma, ainda sem confirmação |
| Atribuição | Identificar quem produziu um conteúdo |
| Cadeia de custódia | Registro de quem teve o item, quando e o que fez com ele |
| Corroboração | Apoio vindo de fonte independente |
| Cronolocalização | Descobrir quando algo foi registrado |
| Fonte primária | Quem produziu ou presenciou; a secundária retransmite |
| Geolocalização | Descobrir onde algo foi registrado |
| Hash | Código que muda se o arquivo for alterado |
| Indício | Fato provado que permite concluir outro (CPP, art. 239) |
| Inferência | Conclusão tirada de premissas |
| Lacuna | Pergunta relevante ainda sem resposta |
| Metadado | Informação sobre o arquivo: data, autor, aparelho |
| OSINT | Informação obtida de fontes abertas |
| Premissa | Informação que sustenta uma inferência |
| Procedência | Caminho do conteúdo desde a origem |
| Reportagem circular | Vários veículos repetindo uma só origem |

## 11. O Xeróque contra este padrão (atualizado em 01/01/2027)

| Requisito | Hoje | Falta |
|---|---|---|
| Finalidade e perfil do caso | **Feito:** ficha do caso, opcional, com aviso por perfil (perfis criados e editados por você, que orientam a IA nas buscas, na leitura e nas ligações); prazo vencido avisa e permite descartar | |
| Nota de fonte e conteúdo | **Feito:** A–F / 1–6, com sugestão para o conteúdo | Confirmar contradições em caso real |
| Confirmado ou suspeito | **Feito:** selo ✓ no fio confirmado (A1, A2, B1, B2); sem selo, não confirmado | Fios de pessoa a ponto são menção, finos e sem selo; ligação entre pessoas é marcada por você, presa a um ponto com fonte |
| Como a fonte sabe, fontes independentes, contradições | **Feito**, só com modelo na nuvem | Revisar a precisão: a IA pode errar a classificação |
| Registro da coleta | URL final, data, hash, ferramenta, original e print da página (visita própria, com data e hash) | Quem coletou, conferir o hash depois |
| Trilha de decisões | Separa código, IA e você | Impedir edição, exportar, registrar acessos |
| Tipo de ponto | **Feito:** nove tipos, sugeridos pela IA e editáveis | Revisar a precisão |
| Tipo de relação entre pontos | **Feito:** onze tipos, criados no cartão; a IA sugere só confirma, contradiz e causou, com trecho | Revisar a precisão |
| Data do fato e linha do tempo | **Feito:** data parcial ou completa, com o trecho; tela própria | A IA pode errar a data: conferir |
| Relatório | **Feito:** HTML no modelo da seção 8, com SHA-256 do arquivo e de cada página coletada (tecla R) | Pacote ZIP com os originais e SHA256SUMS. Faltam assinatura digital e carimbo de tempo |
| Segurança e LGPD | **Feito:** senha de acesso e chaves de API cifradas. Banco de pessoas entre casos. Descarte pelo prazo de guarda, confirmado por você e registrado | Criptografar os dados dos casos (hoje só por disco), modo local |

## 12. Plano de trabalho

- [x] Avaliação das notícias (seções 6.1 e 7) e provedor NVIDIA (falta a chave para testar)
- [x] Ficha do caso
- [x] Linhas confirmadas ou não (selo ✓ desde 02/01/2027; antes, contínua ou tracejada)
- [x] Tipos de ponto, data do fato e linha do tempo
- [x] Tipos de relação entre os pontos
- [x] Relatório com anexos (URL, data, hash)
- [x] Exportar os arquivos originais junto do relatório (ZIP)
- [ ] Matriz de hipóteses (opcional)
- [x] Senha de acesso e chaves de API cifradas
- [x] Descarte pelo prazo de guarda
- [x] Revisão da tela (02/01/2027): menu recolhido, cartões com seções fechadas, quadro com aparência de cortiça e papel; casos como pastas de arquivo e demais telas como folhas de papel
- [x] Quadro em volta do principal, resumo em painel lateral e um fio por pessoa (02/01/2027)
- [x] Organização automática sem sobreposição, fios de barbante, tamanho por volume de material e foco ao clicar (02/01/2027)
- [ ] Antes de uso profissional: disco criptografado, modo local

## 13. Situação das pendências

**DNISP (segurança pública): não há como conferir legalmente.** A Portaria SENASP nº 2, de 12/01/2016, aprovou a 4ª edição e a trata como **documento de acesso restrito** ✅ ([portaria](https://bibliotecadigital.mj.gov.br/bitstream/1/5811/2/PRT_SENASP_2016_2.html)). Há cópia circulando na internet; não foi aberta e não deve ser usada. No lugar dela usamos o artigo da ABIN e a doutrina penitenciária, que descrevem a mesma técnica. Um agente público com acesso pode conferir a aderência.

Ainda sem conferência no original: a página oficial do 3x5x2 (usamos documentos que a reproduzem), o glossário do Protocolo de Berkeley, acórdãos do STJ, normas ISO/ABNT (pagas), Portaria SENASP 82/2014 e procedimentos operacionais de perícia.

## 14. Fontes

Oficiais lidas:
[CPP](https://www.planalto.gov.br/ccivil_03/decreto-lei/del3689compilado.htm) ·
[Lei 13.432/2017](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2017/lei/l13432.htm) ·
[Lei 12.830/2013](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/lei/l12830.htm) ·
[LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm) ·
[Provimento 188/2018](https://www.oab.org.br/leisnormas/legislacao/provimentos/188-2018) ·
[Portaria MJSP 961/2025](https://www.gov.br/mj/pt-br/assuntos/noticias/portaria-do-mjsp-regulamenta-uso-de-tecnologia-em-investigacoes-criminais-e-inteligencia-de-seguranca-publica/portaria-no961-de-24-de-junho-de-2025) ·
[CIA Tradecraft Primer](https://www.cia.gov/resources/csi/static/Tradecraft-Primer-apr09.pdf) ·
[ABIN, artigo sobre a TAD](https://rbi.abin.gov.br/RBI/article/view/232) ·
[Doutrina de Inteligência Penitenciária](https://bibliotecadigital.mj.gov.br/bitstream/1/6424/1/Doutrina_Nacional_de_Inteligencia_Penitenciaria.pdf) ·
[UNODC, manual para analistas](https://www.unodc.org/documents/organized-crime/Law-Enforcement/Criminal_Intelligence_for_Analysts.pdf) (cópia em [azdps.gov](https://www.azdps.gov/sites/default/files/2023-07/Criminal_Intelligence_Manual_for_Analysts.pdf)) ·
[Código de Prática do CPIA](https://assets.publishing.service.gov.uk/media/6b204759b6e89f8fa432d1e1/Revised_CPIA_Code_of_Practice.pdf) ·
[ICD 203](https://archive.dni.gov/files/documents/ICD/ICD-203.pdf) ·
[Protocolo de Berkeley](https://humanrights.berkeley.edu/wp-content/uploads/2026/10/Berkeley-Protocol.md) ·
[3x5x2, BVI FSC](https://www.bvifsc.vg/sites/default/files/L007IntelligenceManagementandGradings.pdf) ·
[3x5x2, Local Government Association](https://www.local.gov.uk/sites/default/files/documents/Intelligence%20Management%20Training.pdf)

A conferir:
[College of Policing, relatório de inteligência](https://www.app.college.police.uk/app/intelligence-management/intelligence-report) ·
[CPS, linhas razoáveis de investigação](https://cps.gov.uk/legal-guidance/disclosure-manual-chapter-5-reasonable-lines-enquiry-and-third-parties) ·
[Manual da ONU sobre entrevista](https://www.unodc.org/res/justice-and-prison-reform/Investigativeinter/Manual_on_Investigative_Interviewing_COUNTERSIGNED.pdf) ·
[Princípios de Méndez](https://www.wcl.american.edu/impact/initiatives-programs/center/publications/documents/upload/mendez-principles.pdf) ·
[ENFSI, relato avaliativo](https://enfsi.eu/wp-content/uploads/2016/09/m1_guideline.pdf) ·
[Revista Brasileira de Ciências Policiais](https://periodicos.pf.gov.br/index.php/RBCP/en/article/download/33/13/90)
