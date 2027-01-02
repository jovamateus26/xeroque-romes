create table if not exists config (chave text primary key, valor jsonb not null);

create table if not exists provedores (
  id serial primary key, nome text not null, tipo text not null check (tipo in ('ollama','openai')),
  url text not null, chave text, criado_em timestamptz not null default now()
);
create table if not exists modelos_tarefa (
  papel text primary key check (papel in ('decidir','resumir','imagem')),
  provedor_id int references provedores(id) on delete set null,
  modelo text not null
);

create table if not exists casos (
  id serial primary key, titulo text not null, alegacao text not null,
  estado text not null default 'novo', etapa text not null default 'coleta', rodada int not null default 0,
  consultas text[] not null default '{}', termos text[] not null default '{}',
  max_paginas int not null default 10, max_rodadas int not null default 2,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
);
create table if not exists material (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  tipo text not null check (tipo in ('link','texto','arquivo')), nome text, url text, mime text,
  conteudo text, bytes bytea, criado_em timestamptz not null default now()
);
create table if not exists tarefas (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  tipo text not null, fila text not null check (fila in ('rede','ia')), descricao text not null,
  entrada jsonb not null default '{}', estado text not null default 'pendente',
  prioridade int not null default 10, tentativas int not null default 0, erro text, resultado text,
  chave_unica text not null, origem_id int,
  criada_em timestamptz not null default now(), iniciada_em timestamptz, terminada_em timestamptz,
  unique (caso_id, chave_unica)
);
create index if not exists tarefas_estado on tarefas (estado, caso_id);

create table if not exists fontes (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  url text not null, titulo text, origem text not null, consulta text, autor text, publicado_em text,
  estado text not null default 'nova', motivo text, posicao int not null default 0, criado_em timestamptz not null default now(),
  unique (caso_id, url)
);
create table if not exists capturas (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  fonte_id int not null references fontes(id) on delete cascade, url_final text not null,
  capturado_em timestamptz not null default now(), hash text not null, ferramenta text not null,
  texto text not null, original bytea, tarefa_id int
);
alter table capturas add column if not exists print bytea;
alter table capturas add column if not exists print_hash text;
alter table capturas add column if not exists print_em timestamptz;
create table if not exists trechos (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  captura_id int not null references capturas(id) on delete cascade,
  inicio int not null, texto text not null, pontos int not null, motivos text[] not null default '{}',
  estado text not null default 'filtrado', relevante boolean, resumo text, posicao text
);
create table if not exists afirmacoes (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  trecho_id int not null references trechos(id) on delete cascade,
  citacao text not null, conferencia text not null, posicao_texto int,
  quem text, quem_como text, quem_confirmado boolean not null default false,
  estado text not null default 'sugerida', criado_em timestamptz not null default now()
);
create table if not exists ligacoes (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  de_id int not null references afirmacoes(id) on delete cascade,
  para_id int not null references afirmacoes(id) on delete cascade,
  tipo text not null, motivo text, criado_por text not null default 'codigo',
  estado text not null default 'sugerida', criado_em timestamptz not null default now(),
  unique (de_id, para_id, tipo)
);
create table if not exists resumos (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  texto text not null, modelo text, criado_em timestamptz not null default now()
);
create table if not exists decisoes (
  id serial primary key, caso_id int references casos(id) on delete cascade, tarefa_id int,
  quem text not null check (quem in ('codigo','ia','voce')), acao text not null, motivo text,
  modelo text, entrada jsonb, saida jsonb, ms int, do_cache boolean not null default false,
  criado_em timestamptz not null default now()
);
create table if not exists cache_ia (
  hash text primary key, modelo text not null, resposta jsonb not null,
  criado_em timestamptz not null default now()
);
-- Resposta que chega depois do descarte não entra: a chave estrangeira recusa.
alter table cache_ia add column if not exists caso_id int references casos(id) on delete cascade;

-- entendimento do pedido, julgamento das fontes e conclusão
alter table casos add column if not exists entendimento jsonb;
alter table casos add column if not exists conclusao jsonb;
alter table casos add column if not exists versao int not null default 0;
alter table fontes add column if not exists resumo_busca text;
alter table fontes add column if not exists pontos int not null default 0;
alter table trechos add column if not exists veredito text;
alter table trechos add column if not exists veredito_ia text;
alter table trechos add column if not exists veredito_de text;
alter table trechos add column if not exists ia_entendeu text;
alter table modelos_tarefa drop constraint if exists modelos_tarefa_papel_check;
alter table modelos_tarefa add constraint modelos_tarefa_papel_check check (papel in ('entender','julgar','decidir','resumir','imagem'));

-- Gemini como tipo próprio: endereço fixo no servidor, você só informa a chave.
alter table provedores drop constraint if exists provedores_tipo_check;
alter table provedores add constraint provedores_tipo_check check (tipo in ('ollama','gemini','openai'));
insert into provedores (nome,tipo,url) select 'Gemini','gemini','https://generativelanguage.googleapis.com/v1beta/openai'
  where not exists (select 1 from provedores where tipo='gemini');

-- v3: elementos centrais, linhas (pontos e fios), ramos, avisos
alter table casos add column if not exists aviso text;
alter table casos add column if not exists origem jsonb;
alter table casos add column if not exists livre jsonb not null default '{"ligado":false,"camadas":2,"porCamada":3}';
alter table fontes add column if not exists categoria text;
alter table fontes add column if not exists chave_url text;
alter table fontes add column if not exists escolhida int;
alter table fontes add column if not exists ramo_id int;
alter table trechos add column if not exists usado boolean not null default false;
alter table trechos add column if not exists repete text;
alter table tarefas add column if not exists ramo_id int;
create table if not exists pontos (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  camada int not null default 1, texto text not null, tipo text not null default 'informacao', sobre text not null default 'fato',
  quem text, quem_confirmado boolean not null default false, citacao text,
  estado text not null default 'sugerido' check (estado in ('sugerido','confirmado','descartado')),
  ativo boolean not null default true, criado_por text not null default 'ia', criado_em timestamptz not null default now()
);
create table if not exists fios (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  de int not null references pontos(id) on delete cascade, para int references pontos(id) on delete cascade,
  relacao text not null check (relacao in ('apoia','contraria'))
);
create unique index if not exists fios_unico on fios (de, coalesce(para,0), relacao);
create table if not exists apoios (
  ponto_id int not null references pontos(id) on delete cascade, trecho_id int not null references trechos(id) on delete cascade,
  primary key (ponto_id, trecho_id)
);
create table if not exists ramos (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  ponto_id int not null references pontos(id) on delete cascade, etapa text not null default 'inicio', restantes int not null default 1,
  criado_em timestamptz not null default now()
);
create table if not exists combinacoes (
  id serial primary key, caso_id int not null references casos(id) on delete cascade, nome text not null,
  ativos int[] not null, texto text, criado_em timestamptz not null default now()
);

-- v4: sem lados; deduções que nascem das ligações
alter table pontos add column if not exists titulo text;
alter table pontos add column if not exists leituras jsonb;
alter table pontos add column if not exists leitura int not null default 0;
alter table pontos add column if not exists pos jsonb;
-- v5: o quadro começa só com os pontos principais
alter table pontos add column if not exists aberto boolean not null default false;
alter table pontos add column if not exists mostrar boolean not null default false;
-- v6: linhas (assuntos) com as informações dentro
alter table pontos add column if not exists linha int references pontos(id) on delete set null;
alter table pontos add column if not exists de_info int references pontos(id) on delete set null;
alter table pontos add column if not exists e_linha boolean not null default false;
-- o que o aprofundamento achou de novo em outro ponto (não se duplica, só se avisa)
alter table ramos add column if not exists repetidos int[] not null default '{}';
create table if not exists elos (
  caso_id int not null references casos(id) on delete cascade,
  de int not null references pontos(id) on delete cascade, para int not null references pontos(id) on delete cascade,
  primary key (de, para)
);
alter table fios drop constraint if exists fios_relacao_check;
delete from fios a using fios b where a.de=b.de and coalesce(a.para,0)=coalesce(b.para,0) and a.id>b.id;
update fios set relacao='linha' where relacao<>'linha';

-- pessoas do caso; apelidos são as chaves de nome que apontam para a mesma pessoa
create table if not exists pessoas (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  nome text not null, apelidos text[] not null, oculta boolean not null default false,
  foto bytea, foto_mime text, foto_em timestamptz, pos jsonb
);
create unique index if not exists pessoas_nome on pessoas (caso_id, (apelidos[1]));

-- banco de pessoas, compartilhado entre os casos
create table if not exists banco_pessoas (
  id serial primary key, nome text not null, apelidos text[] not null, ocupacao text, dados jsonb not null default '{}',
  wikidata text unique, foto bytea, foto_mime text, foto_em timestamptz, criado_em timestamptz not null default now()
);
alter table pessoas add column if not exists banco_id int references banco_pessoas(id) on delete set null;
-- só a ficha criada pela busca automática, e sem nada seu, pode ser apagada ao recusar
alter table banco_pessoas add column if not exists automatica boolean not null default false;
alter table pessoas add column if not exists buscada_em timestamptz;
alter table pessoas add column if not exists busca_erro text;
alter table pessoas add column if not exists auto boolean not null default false;
alter table pessoas add column if not exists recusados text[] not null default '{}';
-- fotos enviadas antes do banco existir passam para ele
do $$ declare p record; novo int; begin
  for p in select * from pessoas where foto is not null and banco_id is null loop
    insert into banco_pessoas (nome,apelidos,foto,foto_mime,foto_em) values (p.nome,p.apelidos,p.foto,p.foto_mime,p.foto_em) returning id into novo;
    update pessoas set banco_id=novo, foto=null where id=p.id;
  end loop;
end $$;

-- foto achada numa notícia: só vale depois que você confirma
alter table pessoas add column if not exists candidata bytea;
alter table pessoas add column if not exists candidata_mime text;
alter table pessoas add column if not exists candidata_info jsonb;

-- NVIDIA já cadastrada (uma vez só: se você remover, não volta). Só falta a chave.
insert into provedores (nome,tipo,url) select 'NVIDIA','openai','https://integrate.api.nvidia.com/v1'
  where not exists (select 1 from config where chave='nvidia_criada') and not exists (select 1 from provedores where url like 'https://integrate.api.nvidia.com/%');
insert into config (chave,valor) values ('nvidia_criada','true') on conflict do nothing;

-- checagem das notícias: como cada fonte sabe, contradições e as notas que você dá
alter table trechos add column if not exists como_sabe text;
alter table trechos add column if not exists como_prova text;
do $$ begin
  if not exists (select 1 from information_schema.columns where table_name='apoios' and column_name='como_sabe') then
    alter table apoios add column como_sabe text, add column como_prova text;
    update apoios a set como_sabe=t.como_sabe, como_prova=t.como_prova from trechos t where t.id=a.trecho_id;
  end if;
end $$;
alter table pontos add column if not exists nota_fonte text check (nota_fonte in ('A','B','C','D','E','F'));
alter table pontos add column if not exists nota_conteudo int check (nota_conteudo between 1 and 6);

-- relações entre pontos (a contradição é um dos tipos)
create table if not exists relacoes (
  id serial primary key, de int not null references pontos(id) on delete cascade, para int not null references pontos(id) on delete cascade,
  tipo text not null, citacao text, desde text, confirmada boolean not null default false, criado_por text not null default 'ia',
  unique (de, para, tipo)
);
do $$ begin
  if to_regclass('contradicoes') is not null then
    insert into relacoes (de,para,tipo,citacao) select ponto_id,outro_id,'contradiz',citacao from contradicoes on conflict do nothing;
    drop table contradicoes;
  end if;
end $$;

-- ficha do caso
alter table casos add column if not exists ficha jsonb;

-- tipo do ponto e data do fato (não é a data da publicação)
alter table pontos add column if not exists categoria text;
alter table pontos add column if not exists data_fato text;
alter table pontos add column if not exists data_prova text;

-- chamadas por minuto de cada provedor (vazio = sem limite). Os gratuitos começam em 30, só na primeira vez.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_name='provedores' and column_name='por_minuto') then
    alter table provedores add column por_minuto int, add column proxima_vaga timestamptz;
    update provedores set por_minuto=30 where tipo='gemini' or url like 'https://integrate.api.nvidia.com/%';
  end if;
end $$;

-- pessoas citadas pelo nome em cada ponto (quem escreveu ou falou fica em "quem")
alter table pontos add column if not exists citados text[];
-- organizações citadas; nulo = a IA não separou (ponto antigo ou modelo local)
alter table pontos add column if not exists organizacoes text[];
do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema=current_schema() and table_name='pessoas' and column_name='tipo') then
    alter table pessoas add column tipo text not null default 'pessoa' check (tipo in ('pessoa','organizacao'));
    -- o que já estava no quadro como pessoa e não é
    update pessoas set tipo='organizacao' where apelidos[1] ~ '\y(policia|secretaria|departamento|ministerio|prefeitura|governo|casa branca|record|tv|rede|jornal|radio|societe|anthropic)\y'
      or apelidos[1] ~ '^empresa\y';
  end if;
end $$;

-- relatórios gerados: o arquivo fica como saiu, com o SHA-256 dele
create table if not exists relatorios (
  id serial primary key, caso_id int not null references casos(id) on delete cascade,
  sha256 text not null, html text not null, criado_em timestamptz not null default now()
);

-- sessões abertas (guarda só o resumo do token do cookie)
create table if not exists sessoes (token text primary key, expira timestamptz not null);

-- ligação entre duas pessoas: só existe presa a um ponto, que é quem traz a fonte
create table if not exists vinculos (
  id serial primary key, de int not null references pessoas(id) on delete cascade, para int not null references pessoas(id) on delete cascade,
  tipo text not null, ponto_id int not null references pontos(id) on delete cascade,
  unique (de, para, tipo, ponto_id), check (de <> para)
);

-- o que foi descartado: sem título, sem texto, sem nome de ninguém
create table if not exists descartes (
  id serial primary key, caso_id int not null, guardar_ate text, paginas int not null, pontos int not null,
  relatorios text[] not null default '{}', descartado_em timestamptz not null default now()
);

-- perfis de investigação: os quatro iniciais entram uma vez só; depois a lista é sua
do $$ begin
  if to_regclass('perfis') is null then
    create table perfis (
      id text primary key default gen_random_uuid()::text, nome text not null, aviso text not null default '',
      ativo boolean not null default true, excluido boolean not null default false, criado_em timestamptz not null default now()
    );
    create unique index perfis_nome on perfis (lower(nome)) where not excluido;
    insert into perfis (id,nome,aviso) values
      ('cidadao','Curioso / cidadão','Reúna informação pública para entender um tema. Não exponha, acuse ou persiga pessoas. A isenção da LGPD só vale para fim particular e não econômico.'),
      ('detetive','Detetive particular','Lei 13.432/2017: só matéria não criminal, de interesse privado do contratante, com contrato escrito e relatório ao final. Não participe de diligência policial.'),
      ('advogado','Advogado (investigação defensiva)','Provimento 188/2018 da OAB: respeite sigilo, privacidade e o que depende de ordem judicial.'),
      ('agente','Agente público','Este app não é homologado e pode enviar dados a terceiros: não coloque dado sigiloso.');
  end if;
end $$;

-- perfil padrão que veio depois: entra uma vez em todo banco, e não volta se você o excluir
with marca as (insert into config (chave,valor) values ('perfil_jornalista','true') on conflict do nothing returning 1)
insert into perfis (id,nome,aviso) select 'jornalista','Jornalista investigativo',
'O mais arrojado dos perfis: vai atrás da verdade e não para na primeira versão.
Siga as pistas que ligam pessoas, empresas, dinheiro, lugares e datas, e pergunte quem ganha com cada fato.
Procure o documento original e pelo menos duas fontes independentes. Ligação no quadro é pista, não prova: só afirme o que a fonte sustenta.
Ouça o outro lado, proteja o sigilo da fonte (Constituição, art. 5º, XIV) e não exponha quem não tem relação com o caso.'
from marca on conflict do nothing;

-- quem fica no centro do quadro; nulo = escolha automática (escolherCentro, em pessoas.ts)
alter table casos add column if not exists principal int references pessoas(id) on delete set null;
