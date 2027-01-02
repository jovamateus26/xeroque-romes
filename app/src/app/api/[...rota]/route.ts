import { balanco } from '../../../lib/linhas';
import { lerFicha, lerPerfil, vencido } from '../../../lib/ficha';
import { TIPOS, lerData } from '../../../lib/tempo';
import { RELACOES, VINCULOS } from '../../../lib/relacoes';
import { descartar } from '../../../lib/descarte';
import { cifrar } from '../../../lib/segredo';
import { DIAS, bloqueadoPor, confere, contarErro, cookie, lerCookie, novoToken, resumir, resumoToken, senhaServe, zerarErros } from '../../../lib/senha';
import { lerLimite } from '../../../lib/limite';
import { gunzipSync } from 'node:zlib';
import { montarPacote } from '../../../lib/pacote';
import { guardarPrint } from '../../../lib/print';
import { montarRelatorio, sha256 } from '../../../lib/relatorio';
import { q, um, decidiu, lerConfig, gravarConfig } from '../../../lib/db';
import { criarTarefa, enfileirar, pausaGeral, reenfileirar } from '../../../lib/filas';
import { iniciarCaso, tarefasDoMaterial, refazer, aprofundar, ligarLivre, pararAprofundamento, pedirConclusao, pontosDoCaso, ligarPontos, soltarPontos, refazerDeducao, pedirSugestoes, limparDeducoes, pedirAgrupamento, promover, revelar } from '../../../lib/pipeline';
import { pessoasDoCaso, fichaDe, vincular, recusar } from '../../../lib/pessoas-db';
import { pedirBusca } from '../../../lib/fotos';
import { testar } from '../../../lib/ia';
import { listarModelos, urlOllama, URL_GEMINI } from '../../../lib/catalogo';

export const dynamic = 'force-dynamic';

class Erro extends Error { constructor(msg: string, public status = 400) { super(msg); } }
const linhas = (v: unknown) => String(v ?? '').split('\n').map((s) => s.trim()).filter(Boolean);
const limitado = (v: unknown, min: number, max: number, padrao: number) =>
  Number.isFinite(Number(v)) && v !== null && v !== '' ? Math.min(max, Math.max(min, Math.trunc(Number(v)))) : padrao;

async function guardarMaterial(casoId: number, f: FormData) {
  let n = 0;
  for (const url of linhas(f.get('links'))) {
    let u: URL;
    try { u = new URL(url); } catch { throw new Erro(`Link inválido: ${url}`); }
    if (!['http:', 'https:'].includes(u.protocol)) throw new Erro(`Só links http(s): ${url}`);
    await q("insert into material (caso_id,tipo,url,nome) values ($1,'link',$2,$2)", [casoId, u.href]); n++;
  }
  const texto = String(f.get('texto') ?? '').trim();
  if (texto) { await q("insert into material (caso_id,tipo,nome,conteudo) values ($1,'texto','texto colado',$2)", [casoId, texto]); n++; }
  for (const a of f.getAll('arquivos')) {
    if (typeof a === 'string' || !a.size) continue;
    if (a.size > 8_000_000) throw new Erro(`${a.name}: máximo de 8 MB por arquivo`);
    const bytes = Buffer.from(await a.arrayBuffer());
    const ehTexto = /\.(txt|md|csv)$/i.test(a.name);
    const mime = ehTexto ? 'text/plain' : a.type;
    if (!ehTexto && mime !== 'application/pdf' && !/^image\/(png|jpe?g|webp)$/.test(mime))
      throw new Erro(`${a.name}: envie PDF, texto ou imagem (PNG, JPG, WEBP)`);
    await q("insert into material (caso_id,tipo,nome,mime,conteudo,bytes) values ($1,'arquivo',$2,$3,$4,$5)",
      [casoId, a.name, mime, ehTexto ? bytes.toString('utf8') : null, bytes]); n++;
  }
  return n;
}

const idsPerfis = async () => (await q('select id from perfis')).map((p) => p.id as string);

async function corpo(req: Request): Promise<any> {
  try { return await req.json(); } catch { throw new Erro('corpo inválido'); }
}

async function acaoCaso(id: number, acao: string) {
  const c = await um('select * from casos where id=$1', [id]);
  if (!c) throw new Erro('caso não encontrado', 404);
  if (acao === 'iniciar' && c.estado === 'novo') await iniciarCaso(id);
  else if (acao === 'pausar' && c.estado === 'rodando') await q("update casos set estado='pausado' where id=$1", [id]);
  else if (acao === 'retomar' && ['pausado', 'cancelado'].includes(c.estado)) {
    if (c.estado === 'cancelado') await q("update tarefas set estado='pendente', erro=null where caso_id=$1 and estado='cancelada'", [id]);
    await q("update casos set estado='rodando', aviso=null where id=$1", [id]);
    await reenfileirar(id);
  } else if (acao === 'cancelar' && c.estado !== 'novo') {
    await q("update casos set estado='cancelado', livre = livre || '{\"ligado\":false}' where id=$1", [id]);
    await q("update ramos set etapa='fim' where caso_id=$1", [id]);
    await q("update tarefas set estado='cancelada', terminada_em=now() where caso_id=$1 and estado in ('pendente','rodando','pausada')", [id]);
  } else throw new Erro(`Não dá para ${acao} um caso ${c.estado}.`);
  await decidiu({ casoId: id, quem: 'voce', acao: `${acao} o caso` });
}

async function acaoTarefa(id: number, acao: string) {
  const sql: Record<string, [string, string]> = {
    cancelar: ["estado='cancelada', terminada_em=now()", "('pendente','rodando','pausada')"],
    pausar: ["estado='pausada'", "('pendente')"],
    retomar: ["estado='pendente'", "('pausada')"],
    repetir: ["estado='pendente', erro=null, resultado=null", "('falhou','cancelada','feita')"],
  };
  if (!sql[acao]) throw new Erro('ação desconhecida');
  const t = await um(`update tarefas set ${sql[acao][0]} where id=$1 and estado in ${sql[acao][1]} returning *`, [id]);
  if (!t) throw new Erro('A tarefa mudou de estado; atualize a tela.', 409);
  await decidiu({ casoId: t.caso_id, tarefaId: id, quem: 'voce', acao: `${acao} a tarefa: ${t.descricao}` });
  if (acao === 'repetir' || acao === 'retomar') {
    // Caso já encerrado volta a rodar para executar a tarefa.
    await q("update casos set estado='rodando' where id=$1 and estado in ('concluido','cancelado')", [t.caso_id]);
    const c = await um('select estado from casos where id=$1', [t.caso_id]);
    if (c?.estado === 'rodando' && !(await pausaGeral())) await enfileirar(t);
  }
}

const semChave = `select id,nome,tipo,url,por_minuto,(chave is not null and chave<>'') as tem_chave from provedores`;

async function rotear(req: Request, rota: string[]): Promise<unknown> {
  const [a, b, c] = rota;
  const id = Number(b);
  if (b !== undefined && a !== 'perfis' && !['pausa', 'lote'].includes(b) && !Number.isInteger(id)) throw new Erro('rota inválida', 404);
  const url = new URL(req.url);
  const m = req.method;

  if (a === 'status' && m === 'GET') {
    const visto = await lerConfig('trabalhador_visto', 0);
    const n = await um(`select count(*) filter (where estado='pendente')::int pendentes, count(*) filter (where estado='rodando')::int rodando,
      count(*) filter (where estado='falhou')::int falhas from tarefas`);
    return { trabalhador: Date.now() - visto < 30_000, pausado: await pausaGeral(), ...n };
  }

  if (a === 'descartes' && m === 'GET') return q('select * from descartes order by id desc limit 200');

  if (a === 'casos') {
    if (!b && m === 'GET')
      return q(`select c.id,c.titulo,c.alegacao,c.estado,c.etapa,c.criado_em,c.ficha,
        (select count(*)::int from tarefas t where t.caso_id=c.id and t.estado in ('pendente','rodando')) abertas,
        (select count(*)::int from tarefas t where t.caso_id=c.id) tarefas,
        (select count(*)::int from capturas x where x.caso_id=c.id) capturas,
        (select count(*)::int from pontos x where x.caso_id=c.id and x.estado<>'descartado' and x.tipo not in ('deducao','linha')) pontos from casos c order by c.id desc`);
    if (!b && m === 'POST') {
      const f = await req.formData();
      const titulo = String(f.get('titulo') ?? '').trim(), alegacao = String(f.get('alegacao') ?? '').trim();
      if (!titulo || !alegacao) throw new Erro('Preencha o título e a afirmação a investigar.');
      const novo = await um(`insert into casos (titulo,alegacao,consultas,termos,max_paginas,max_rodadas) values ($1,$2,$3,$4,$5,$6) returning id`,
        [titulo.slice(0, 200), alegacao.slice(0, 2000), linhas(f.get('consultas')).slice(0, 8), linhas(f.get('termos')).slice(0, 30),
         limitado(f.get('max_paginas'), 1, 30, 10), limitado(f.get('max_rodadas'), 0, 4, 2)]);
      try { await guardarMaterial(novo!.id, f); }
      catch (e) { await q('delete from casos where id=$1', [novo!.id]); throw e; }
      const ficha = lerFicha(Object.fromEntries(f), await idsPerfis());
      if (ficha) await q('update casos set ficha=$2 where id=$1', [novo!.id, JSON.stringify(ficha)]);
      if (f.get('iniciar') === 'sim') await iniciarCaso(novo!.id);
      return { id: novo!.id };
    }
    if (b && !c && m === 'DELETE') {
      const caso = await um('select ficha,estado from casos where id=$1', [id]);
      if (!caso) throw new Erro('caso não encontrado', 404);
      if (!vencido(caso.ficha)) throw new Erro('O prazo de guarda deste caso não venceu. Para descartar antes, mude a data na ficha.');
      if (caso.estado === 'rodando') throw new Erro('Pause a investigação antes de descartar.');
      await descartar(id);
      return { ok: true };
    }
    if (c === 'acao' && m === 'POST') { await acaoCaso(id, (await corpo(req)).acao); return { ok: true }; }
    if (c === 'ficha' && m === 'PUT') {
      const ficha = lerFicha(await corpo(req), await idsPerfis());
      const x = await um('update casos set ficha=$2, atualizado_em=now() where id=$1 returning id', [id, ficha && JSON.stringify(ficha)]);
      if (!x) throw new Erro('caso não encontrado', 404);
      await decidiu({ casoId: id, quem: 'voce', acao: 'preencher a ficha do caso', saida: ficha });
      return { ok: true };
    }
    if (c === 'entendimento' && m === 'PUT') {
      if (!(await um('select 1 from casos where id=$1', [id]))) throw new Erro('caso não encontrado', 404);
      await refazer(id, await corpo(req));
      return { ok: true };
    }
    if (c === 'livre' && m === 'POST') {
      const d = await corpo(req);
      if (!(await um("select 1 from casos where id=$1 and estado<>'novo'", [id]))) throw new Erro('caso não encontrado', 404);
      if (d.parar) await pararAprofundamento(id);
      else await ligarLivre(id, limitado(d.camadas, 1, 4, 2), limitado(d.porCamada, 1, 6, 3));
      await reenfileirar(id);
      return { ok: true };
    }
    if (c === 'conclusao' && m === 'POST') { await pedirConclusao(id); return { ok: true }; }
    if (c === 'ligar' && m === 'POST') { const d = await corpo(req); const no = await ligarPontos(id, Number(d.de), Number(d.para)); await reenfileirar(id); return { id: no }; }
    if (c === 'soltar' && m === 'POST') { const d = await corpo(req); await soltarPontos(id, Number(d.de), Number(d.para)); await reenfileirar(id); return { ok: true }; }
    if (c === 'arrumar' && m === 'POST') {
      await q('update pontos set pos=null where caso_id=$1', [id]);
      await q('update pessoas set pos=null where caso_id=$1', [id]);
      return { ok: true };
    }
    if (c === 'centro' && m === 'PUT') {
      const { pessoa } = await corpo(req); // nulo: volta à escolha automática
      if (pessoa !== null && !(Number.isInteger(pessoa) && await um('select 1 from pessoas where id=$1 and caso_id=$2', [pessoa, id]))) throw new Erro('escolha alguém deste caso');
      await q('update casos set principal=$2 where id=$1', [id, pessoa]);
      return { ok: true };
    }
    if (c === 'posicoes' && m === 'POST') {
      const d = await corpo(req); // desfaz o arrumar; o que você moveu depois dele fica
      for (const tabela of ['pontos', 'pessoas'] as const) {
        const lista = (Array.isArray(d[tabela]) ? d[tabela] : []).filter((p: any) => Number.isInteger(p?.id) && Number.isFinite(p.x) && Number.isFinite(p.y)).slice(0, 500);
        for (const p of lista) await q(`update ${tabela} set pos=$3 where id=$1 and caso_id=$2 and pos is null`, [p.id, id, JSON.stringify({ x: Math.round(p.x), y: Math.round(p.y) })]);
      }
      return { ok: true };
    }
    if (c === 'agrupar' && m === 'POST') { await pedirAgrupamento(id); return { ok: true }; }
    if (c === 'sugerir' && m === 'POST') { await pedirSugestoes(id); return { ok: true }; }
    if (c === 'combinacoes' && m === 'POST') {
      const nome = String((await corpo(req)).nome ?? '').trim().slice(0, 80);
      if (!nome) throw new Erro('dê um nome à combinação');
      const bal = balanco(await pontosDoCaso(id));
      const caso = await um('select conclusao from casos where id=$1', [id]);
      const ligados = (await q("select id from pontos where caso_id=$1 and ativo and estado<>'descartado' order by id", [id])).map((p) => p.id);
      await q('insert into combinacoes (caso_id,nome,ativos,texto) values ($1,$2,$3,$4)', [id, nome, ligados, caso?.conclusao?.porCombinacao?.[bal.chave] ?? null]);
      return { ok: true };
    }
    if (c === 'material' && m === 'POST') {
      const caso = await um('select estado from casos where id=$1', [id]);
      if (!caso) throw new Erro('caso não encontrado', 404);
      const n = await guardarMaterial(id, await req.formData());
      if (n && caso.estado !== 'novo') {
        if (caso.estado === 'concluido') await q("update casos set estado='rodando', etapa='ler2' where id=$1", [id]);
        await tarefasDoMaterial(id);
      }
      return { adicionados: n };
    }
    if (c === 'relatorios' && m === 'GET')
      return q('select id,sha256,criado_em from relatorios where caso_id=$1 order by id desc', [id]);
    if (c === 'relatorios' && m === 'POST') {
      const caso = await um('select * from casos where id=$1', [id]);
      if (!caso) throw new Erro('caso não encontrado', 404);
      const capturas = await q(`select x.id,x.url_final,x.capturado_em,x.hash,x.ferramenta,x.texto,x.original,x.print_hash,x.print_em,f.titulo from capturas x
        join fontes f on f.id=x.fonte_id where x.caso_id=$1 order by x.id`, [id]);
      const html = montarRelatorio({
        caso: { ...caso, consultas: (await q('select distinct consulta from fontes where caso_id=$1 and consulta is not null order by 1', [id])).map((x) => x.consulta) }, capturas: capturas.map((x) => ({ ...x, original: undefined, original_sha: x.original ? sha256(gunzipSync(x.original)) : null })),
        perfil: await um('select nome,aviso from perfis where id=$1', [caso.ficha?.perfil ?? null]) as any,
        pontos: await pontosDoCaso(id), pessoas: (await pessoasDoCaso(id)).filter((p: any) => !p.oculta) as any, geradoEm: new Date(),
        apoios: await q(`select a.ponto_id, t.texto, t.repete, a.como_sabe, f.autor, f.url, f.publicado_em, t.captura_id
          from apoios a join trechos t on t.id=a.trecho_id join capturas x on x.id=t.captura_id join fontes f on f.id=x.fonte_id where t.caso_id=$1`, [id]),
        relacoes: await q('select r.* from relacoes r join pontos p on p.id=r.de where p.caso_id=$1 order by r.id', [id]),
        vinculos: await q('select v.* from vinculos v join pessoas p on p.id=v.de where p.caso_id=$1 order by v.id', [id]),
        falharam: await q("select url,titulo,motivo from fontes where caso_id=$1 and estado in ('falhou','pista') order by id", [id]),
        modelos: (await q('select distinct modelo from decisoes where caso_id=$1 and modelo is not null order by 1', [id])).map((x) => x.modelo),
      });
      const r = await um('insert into relatorios (caso_id,sha256,html) values ($1,$2,$3) returning id,sha256,criado_em', [id, sha256(html), html]);
      await decidiu({ casoId: id, quem: 'voce', acao: 'gerar relatório', motivo: `SHA-256 ${r!.sha256}` });
      return r;
    }
    if (c === 'decisoes' && m === 'GET')
      return q('select * from decisoes where caso_id=$1 order by id desc limit 300', [id]);
    if (c === 'coletado' && m === 'GET')
      return {
        fontes: await q(`select f.*, x.id captura_id, x.url_final, x.capturado_em, x.hash, x.ferramenta, length(x.texto) caracteres
          from fontes f left join lateral (select * from capturas where fonte_id=f.id order by id desc limit 1) x on true
          where f.caso_id=$1 order by (x.id is null), (f.estado='nova'), x.id, f.posicao, f.id`, [id]),
        trechos: await q('select * from trechos where caso_id=$1 order by captura_id, pontos desc', [id]),
      };
    if (b && !c && m === 'GET') {
      const caso = await um('select * from casos where id=$1', [id]);
      if (!caso) throw new Erro('caso não encontrado', 404);
      const pontos = await q('select * from pontos where caso_id=$1 order by camada, id', [id]);
      return {
        caso,
        pessoas: await pessoasDoCaso(id),
        contagem: await q('select estado, count(*)::int n from tarefas where caso_id=$1 group by estado', [id]),
        agora: await q("select id,descricao,fila,iniciada_em from tarefas where caso_id=$1 and estado='rodando' order by id", [id]),
        material: await q('select id,tipo,nome,url,mime from material where caso_id=$1 order by id', [id]),
        pontos,
        fios: await q('select * from fios where caso_id=$1', [id]),
        elos: await q('select de,para from elos where caso_id=$1', [id]),
        apoios: await q(`select a.ponto_id, t.id trecho_id, t.texto, t.repete, a.como_sabe, a.como_prova, f.autor, f.url, f.titulo, f.origem, f.publicado_em, x.id captura_id, x.ferramenta, x.url_final, x.print_em
          from apoios a join trechos t on t.id=a.trecho_id join capturas x on x.id=t.captura_id join fontes f on f.id=x.fonte_id where t.caso_id=$1`, [id]),
        relacoes: await q('select r.* from relacoes r join pontos p on p.id=r.de where p.caso_id=$1 order by r.id', [id]),
        vinculos: await q('select v.* from vinculos v join pessoas p on p.id=v.de where p.caso_id=$1 order by v.id', [id]),
        combinacoes: await q('select * from combinacoes where caso_id=$1 order by id', [id]),
        ramos: await q('select id,ponto_id,etapa,repetidos from ramos where caso_id=$1 order by id', [id]),
        falharam: await q("select id,url,titulo,motivo,estado from fontes where caso_id=$1 and estado in ('falhou','pista') order by estado,id", [id]),
      };
    }
  }

  if (a === 'banco' && b && c === 'foto' && m === 'GET') {
    const f = await um('select foto,foto_mime from banco_pessoas where id=$1 and foto is not null', [id]);
    if (!f) throw new Erro('sem foto', 404);
    return new Response(new Uint8Array(f.foto), { headers: { 'content-type': f.foto_mime, 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=31536000' } });
  }

  if (a === 'pessoas' && b) {
    const p = await um('select id,caso_id,apelidos,banco_id from pessoas where id=$1', [id]);
    if (!p) throw new Erro('pessoa não encontrada', 404);
    if (c === 'candidata' && m === 'GET') {
      const f = await um('select candidata,candidata_mime from pessoas where id=$1 and candidata is not null', [id]);
      if (!f) throw new Erro('sem foto', 404);
      return new Response(new Uint8Array(f.candidata), { headers: { 'content-type': f.candidata_mime, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' } });
    }
    if (c === 'candidata' && m === 'POST') {
      const { aceitar } = await corpo(req);
      if (aceitar) {
        const ficha = await fichaDe(id);
        const x = await q(`update banco_pessoas b set automatica=false, foto=p.candidata, foto_mime=p.candidata_mime, foto_em=now(),
            dados=b.dados||jsonb_build_object('autor',p.candidata_info->>'site','licenca','imagem de notícia: direitos do veículo ou autor',
              'origem',p.candidata_info->>'pagina','credito',p.candidata_info)
          from pessoas p where p.id=$1 and b.id=$2 and p.candidata is not null returning b.id`, [id, ficha]);
        if (!x.length) throw new Erro('não há foto para confirmar');
      }
      await q(`update pessoas set recusados=case when $2 then recusados else recusados||(candidata_info->>'imagem') end,
        buscada_em=case when $2 then buscada_em end, candidata=null, candidata_mime=null, candidata_info=null where id=$1 and candidata is not null`, [id, !!aceitar]);
      return { ok: true };
    }
    if (c === 'foto' && m === 'POST') {
      const a = (await req.formData()).get('foto');
      if (!(a instanceof File) || !/^image\/(png|jpeg|webp)$/.test(a.type) || a.size > 5_000_000) throw new Erro('Envie uma imagem PNG, JPG ou WEBP de até 5 MB.');
      const ficha = await fichaDe(id);
      await q(`update banco_pessoas set automatica=false, foto=$2, foto_mime=$3, foto_em=now(), dados=dados-'autor'-'licenca'-'origem' where id=$1`, [ficha, Buffer.from(await a.arrayBuffer()), a.type]);
      await q('update pessoas set auto=false where id=$1', [id]);
      return { ok: true };
    }
    if (c === 'vincular' && m === 'POST') {
      const ficha = Number((await corpo(req)).banco);
      if (!(await um('select 1 from banco_pessoas where id=$1', [ficha]))) throw new Erro('ficha não encontrada', 404);
      await vincular(id, ficha, false);
      return { ok: true };
    }
    if (c === 'recusar' && m === 'POST') { await recusar(id, Number((await corpo(req)).banco)); return { ok: true }; }
    if (c === 'buscar' && m === 'POST') { await pedirBusca(id); return { ok: true }; }
    if (c === 'vinculos' && m === 'POST') {
      const d = await corpo(req), para = Number(d.para), ponto = Number(d.ponto);
      if (!Object.hasOwn(VINCULOS, String(d.tipo)) || !Number.isInteger(para) || !Number.isInteger(ponto) || para === id) throw new Erro('Escolha o tipo, a outra pessoa e a fonte.');
      const vale = await um(`select 1 from pessoas x join pontos p on p.caso_id=x.caso_id where x.id=$1 and x.caso_id=$2 and p.id=$3
        and exists (select 1 from apoios where ponto_id=p.id)`, [para, p.caso_id, ponto]);
      if (!vale) throw new Erro('A ligação precisa de um ponto deste caso que tenha fonte.');
      await q('insert into vinculos (de,para,tipo,ponto_id) values ($1,$2,$3,$4) on conflict do nothing', [id, para, d.tipo, ponto]);
      await decidiu({ casoId: p.caso_id, quem: 'voce', acao: `ligar a pessoa ${id} à ${para}`, entrada: d });
      return { ok: true };
    }
    if (c === 'juntar' && m === 'POST') {
      const alvo = Number((await corpo(req)).em);
      // shortcut: juntar não tem volta; guardar os apelidos de origem se alguém precisar separar.
      const x = alvo !== id && await um('update pessoas set apelidos=apelidos||$3 where id=$1 and caso_id=$2 returning id', [alvo, p.caso_id, p.apelidos]);
      if (!x) throw new Erro('escolha outra pessoa do mesmo caso');
      // As ligações vão junto para quem fica.
      await q(`insert into vinculos (de,para,tipo,ponto_id)
        select case when de=$1 then $2 else de end, case when para=$1 then $2 else para end, tipo, ponto_id from vinculos
        where (de=$1 and para<>$2) or (para=$1 and de<>$2) on conflict do nothing`, [id, alvo]);
      await q('update casos set principal=$2 where principal=$1', [id, alvo]);
      await q('delete from pessoas where id=$1', [id]);
      return { ok: true };
    }
    if (!c && m === 'PATCH') {
      const d = await corpo(req);
      if (d.tipo === 'pessoa' || d.tipo === 'organizacao') await q('update pessoas set tipo=$2 where id=$1', [id, d.tipo]);
      if (typeof d.oculta === 'boolean') await q('update pessoas set oculta=$2 where id=$1', [id, d.oculta]);
      if (d.pos && Number.isFinite(d.pos.x) && Number.isFinite(d.pos.y)) await q('update pessoas set pos=$2 where id=$1', [id, JSON.stringify({ x: Math.round(d.pos.x), y: Math.round(d.pos.y) })]);
      return { ok: true };
    }
  }

  if (a === 'vinculos' && b && m === 'DELETE') {
    const v = await um('delete from vinculos v using pessoas p where v.id=$1 and p.id=v.de returning p.caso_id', [id]);
    if (!v) throw new Erro('ligação não encontrada', 404);
    await decidiu({ casoId: v.caso_id, quem: 'voce', acao: `apagar a ligação entre pessoas ${id}` });
    return { ok: true };
  }

  if (a === 'capturas' && b && c === 'print') {
    if (m === 'POST') {
      await guardarPrint(id).catch((e) => { throw new Erro(`não consegui tirar o print: ${e.message.slice(0, 200)}`); });
      return { ok: true };
    }
    const x = await um('select print from capturas where id=$1 and print is not null', [id]);
    if (!x) throw new Erro('sem print', 404);
    return new Response(new Uint8Array(x.print), { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff' } });
  }

  if (a === 'relatorios' && b && c === 'pacote' && m === 'GET') {
    const r = await um('select caso_id,html,criado_em from relatorios where id=$1', [id]);
    if (!r) throw new Erro('relatório não encontrado', 404);
    // Só o que já existia quando o relatório saiu, na mesma ordem do anexo dele.
    const capturas = await q('select texto,original,case when print_em<=$2 then print end print from capturas where caso_id=$1 and capturado_em<=$2 order by id', [r.caso_id, r.criado_em]);
    const material = await q('select id,nome,bytes,conteudo from material where caso_id=$1 and criado_em<=$2 order by id', [r.caso_id, r.criado_em]);
    const dados = montarPacote(r.html, capturas.map((x) => ({ texto: x.texto, original: x.original ? gunzipSync(x.original) : null, print: x.print })), material as any);
    return new Response(new Uint8Array(dados), { headers: { 'content-type': 'application/zip', 'x-content-type-options': 'nosniff',
      'content-disposition': `attachment; filename="pacote-caso-${r.caso_id}-${id}.zip"` } });
  }
  if (a === 'relatorios' && b && m === 'GET') {
    const r = await um('select caso_id,html from relatorios where id=$1', [id]);
    if (!r) throw new Erro('relatório não encontrado', 404);
    // Sempre como arquivo para baixar: são os mesmos bytes que o SHA-256 mede.
    return new Response(r.html, { headers: { 'content-type': 'text/html; charset=utf-8', 'x-content-type-options': 'nosniff',
      'content-disposition': `attachment; filename="relatorio-caso-${r.caso_id}-${id}.html"` } });
  }
  if (a === 'capturas' && b && m === 'GET') {
    const x = await um(`select x.id,x.caso_id,x.url_final,x.capturado_em,x.hash,x.ferramenta,x.texto,f.titulo,f.autor,f.publicado_em
      from capturas x join fontes f on f.id=x.fonte_id where x.id=$1`, [id]);
    if (!x) throw new Erro('captura não encontrada', 404);
    return x;
  }

  if (a === 'tarefas') {
    if (!b && m === 'GET') {
      const caso = Number(url.searchParams.get('caso')) || null;
      return q(`select t.*, c.titulo caso, c.estado caso_estado from tarefas t join casos c on c.id=t.caso_id
        where ($1::int is null or t.caso_id=$1)
        order by case t.estado when 'rodando' then 0 when 'pendente' then 1 when 'pausada' then 2 when 'falhou' then 3 else 4 end,
          case when t.estado='pendente' then t.prioridade end, case when t.estado='pendente' then t.id end, t.terminada_em desc nulls last
        limit 300`, [caso]);
    }
    if (c === 'acao' && m === 'POST') { await acaoTarefa(id, (await corpo(req)).acao); return { ok: true }; }
  }

  if (a === 'fila' && b === 'pausa' && m === 'POST') {
    const pausar = !!(await corpo(req)).pausado;
    await gravarConfig('pausado_geral', pausar);
    if (!pausar) await reenfileirar();
    await decidiu({ quem: 'voce', acao: pausar ? 'pausar todas as filas' : 'retomar todas as filas' });
    return { ok: true };
  }

  if (a === 'pontos' && b && c === 'relacoes' && m === 'POST') {
    const d = await corpo(req), para = Number(d.para), desde = lerData(d.desde);
    if (!Object.hasOwn(RELACOES, String(d.tipo)) || !Number.isInteger(para) || para === id) throw new Erro('Escolha o tipo e outro ponto.');
    if (String(d.desde ?? '').trim() && !desde) throw new Erro('Data inválida. Use 2026, 03/2026 ou 15/03/2026.');
    const dois = await um('select de_.caso_id from pontos de_ join pontos p on p.caso_id=de_.caso_id where de_.id=$1 and p.id=$2', [id, para]);
    if (!dois) throw new Erro('ponto não encontrado', 404);
    await q(`insert into relacoes (de,para,tipo,desde,criado_por) values ($1,$2,$3,$4,'voce') on conflict (de,para,tipo) do update set desde=$4`, [id, para, d.tipo, desde]);
    await decidiu({ casoId: dois.caso_id, quem: 'voce', acao: `relacionar o ponto ${id} com o ${para}`, entrada: d });
    return { ok: true };
  }
  if (a === 'relacoes' && b && (m === 'PATCH' || m === 'DELETE')) {
    const r = await um('select r.*, p.caso_id from relacoes r join pontos p on p.id=r.de where r.id=$1', [id]);
    if (!r) throw new Erro('relação não encontrada', 404);
    if (m === 'DELETE') await q('delete from relacoes where id=$1', [id]);
    else await q('update relacoes set confirmada=$2 where id=$1', [id, (await corpo(req)).confirmada === true]);
    await decidiu({ casoId: r.caso_id, quem: 'voce', acao: `${m === 'DELETE' ? 'apagar' : 'confirmar ou desconfirmar'} a relação ${id}` });
    return { ok: true };
  }
  if (a === 'pontos' && c === 'aprofundar' && m === 'POST') {
    const novo = await aprofundar(id);
    return { ok: true, ja: !novo };
  }

  if (a === 'combinacoes' && b) {
    const x = await um('select * from combinacoes where id=$1', [id]);
    if (!x) throw new Erro('combinação não encontrada', 404);
    if (c === 'aplicar' && m === 'POST') { // Linha criada depois da combinação fica como está.
      await q("update pontos set ativo = id = any($2) where caso_id=$1 and (tipo<>'linha' or id <= (select coalesce(max(i),0) from unnest($2::int[]) i))", [x.caso_id, x.ativos]); return { ok: true }; }
    if (m === 'DELETE') { await q('delete from combinacoes where id=$1', [id]); return { ok: true }; }
  }

  if (a === 'pontos' && b && m === 'PATCH') {
    const d = await corpo(req);
    if (d.estado !== undefined && !['sugerido', 'confirmado', 'descartado'].includes(d.estado)) throw new Erro('estado inválido');
    const quem = d.quem === undefined ? undefined : String(d.quem).trim().slice(0, 120) || null;
    if (d.pos && Number.isFinite(d.pos.x) && Number.isFinite(d.pos.y)) await q('update pontos set pos=$2 where id=$1', [id, JSON.stringify({ x: Math.round(d.pos.x), y: Math.round(d.pos.y) })]);
    if (Number.isInteger(d.leitura)) await q(`update pontos set leitura=$2::int, texto=leituras->($2::int)->>'texto', titulo=leituras->($2::int)->>'titulo' where id=$1 and leituras->($2::int) is not null`, [id, d.leitura]);
    if (typeof d.aberto === 'boolean') await q('update pontos set aberto=$2 where id=$1', [id, d.aberto]);
    if (d.revelar) await revelar(id);
    if (typeof d.promover === 'boolean') await promover(id, d.promover);
    if (d.refazer) { const p = await um("select caso_id from pontos where id=$1 and tipo='deducao'", [id]); if (p) { await refazerDeducao(p.caso_id, id); await reenfileirar(p.caso_id); } }
    if ('ABCDEF'.split('').includes(d.nota_fonte)) await q('update pontos set nota_fonte=$2 where id=$1', [id, d.nota_fonte]);
    if ([1, 2, 3, 4, 5, 6].includes(d.nota_conteudo)) await q('update pontos set nota_conteudo=$2 where id=$1', [id, d.nota_conteudo]);
    if (d.categoria === '' || Object.hasOwn(TIPOS, String(d.categoria))) await q('update pontos set categoria=nullif($2,\'\') where id=$1', [id, d.categoria]);
    if (typeof d.data_fato === 'string') {
      const data = lerData(d.data_fato);
      if (d.data_fato.trim() && !data) throw new Erro('Data inválida. Use 2026, 03/2026 ou 15/03/2026.');
      // Data digitada por você não tem trecho da IA.
      await q('update pontos set data_fato=$2, data_prova=null where id=$1', [id, data]);
    }
    const x = await um(`update pontos set estado=coalesce($2,estado), ativo=coalesce($3,ativo), quem=case when $4 then $5 else quem end,
      quem_confirmado=coalesce($6,quem_confirmado) where id=$1 returning *`,
      [id, d.estado ?? null, typeof d.ativo === 'boolean' ? d.ativo : null, quem !== undefined, quem ?? null, typeof d.quem_confirmado === 'boolean' ? d.quem_confirmado : null]);
    if (!x) throw new Erro('ponto não encontrado', 404);
    if (d.estado === 'descartado' && x.tipo === 'deducao' && x.criado_por === 'voce') { await q('delete from pontos where id=$1', [id]); await limparDeducoes(x.caso_id); }
    if (d.estado || quem !== undefined || d.nota_fonte || d.nota_conteudo || d.categoria !== undefined || d.data_fato !== undefined) await decidiu({ casoId: x.caso_id, quem: 'voce', acao: `revisar o ponto ${id}`, entrada: d });
    return x;
  }

  // A chave nunca volta para o navegador.
  if (a === 'config' && m === 'GET')
    return {
      provedores: await q(`${semChave} order by id`),
      modelos: await q('select * from modelos_tarefa'),
      lote: await lerConfig('trechos_por_chamada', 1),
    };
  if (a === 'config' && b === 'lote' && m === 'PUT') {
    await gravarConfig('trechos_por_chamada', limitado((await corpo(req)).lote, 1, 6, 1));
    return { ok: true };
  }
  if (a === 'modelos' && m === 'PUT') {
    const d = await corpo(req);
    if (!['entender', 'julgar', 'decidir', 'resumir', 'imagem'].includes(d.papel) || !String(d.modelo ?? '').trim()) throw new Erro('Escolha o modelo.');
    const p = await um('select tipo,chave from provedores where id=$1', [Number(d.provedor_id)]);
    if (!p) throw new Erro('provedor não encontrado', 404);
    if (p.tipo === 'gemini' && !p.chave) throw new Erro('Salve a chave do Gemini antes de usá-lo numa tarefa.');
    await q(`insert into modelos_tarefa (papel,provedor_id,modelo) values ($1,$2,$3)
      on conflict (papel) do update set provedor_id=$2, modelo=$3`, [d.papel, Number(d.provedor_id), String(d.modelo).trim()]);
    return { ok: true };
  }
  if (a === 'perfis') {
    if (!b && m === 'GET')
      return q("select p.id,p.nome,p.aviso,p.ativo,p.excluido,(select count(*)::int from casos c where c.ficha->>'perfil'=p.id) casos from perfis p order by lower(p.nome)");
    if (b && m === 'DELETE') {
      // Em uso: só some da lista, para o caso e o relatório não perderem o nome.
      const [x] = await q("update perfis set excluido=true where id=$1 and exists (select 1 from casos where ficha->>'perfil'=$1) returning id", [b]);
      if (!x) await q('delete from perfis where id=$1', [b]);
      return { ok: true };
    }
    const d = lerPerfil(await corpo(req));
    if ('erro' in d) throw new Erro(d.erro);
    try {
      if (!b && m === 'POST') {
        if (!d.nome) throw new Erro('Dê um nome ao perfil.');
        return await um('insert into perfis (nome,aviso) values ($1,$2) returning id', [d.nome, d.aviso ?? '']);
      }
      if (b && m === 'PATCH') {
        const x = await um('update perfis set nome=coalesce($2,nome), aviso=coalesce($3,aviso), ativo=coalesce($4,ativo) where id=$1 and not excluido returning id',
          [b, d.nome ?? null, d.aviso ?? null, d.ativo ?? null]);
        if (!x) throw new Erro('perfil não encontrado', 404);
        return { ok: true };
      }
    } catch (e: any) {
      if (e.code === '23505') throw new Erro('Já existe um perfil com esse nome.');
      throw e;
    }
  }

  if (a === 'provedores') {
    const atual = b ? await um('select * from provedores where id=$1', [id]) : undefined;
    if (b && !atual) throw new Erro('provedor não encontrado', 404);
    if (c === 'testar' && m === 'POST') return testar(atual, String((await corpo(req)).modelo ?? '').trim());
    if (c === 'modelos' && m === 'GET') return listarModelos(atual);
    if (m === 'DELETE') {
      if (atual.tipo !== 'openai') throw new Erro('Só provedores genéricos podem ser removidos.');
      await q('delete from provedores where id=$1', [id]);
      return { ok: true };
    }
    const d = await corpo(req);
    const tipo = atual?.tipo ?? d.tipo;
    if (!['ollama', 'gemini', 'openai'].includes(tipo)) throw new Erro('tipo inválido');
    const nome = String(d.nome ?? atual?.nome ?? '').trim();
    // O endereço dos provedores conhecidos é decidido aqui; só o genérico aceita o que vier da tela.
    const end = tipo === 'gemini' ? URL_GEMINI : tipo === 'ollama' ? (atual?.url ?? urlOllama()) : String(d.url ?? '').trim();
    if (!nome || !/^https?:\/\/\S+$/.test(end)) throw new Erro('Informe o nome e a URL (http...).');
    const chave = String(d.chave ?? '').trim() || null;
    // Ausente mantém o que está salvo; vazio tira o limite.
    const guardada = chave && cifrar(chave);
    const porMinuto = d.por_minuto === undefined ? atual?.por_minuto ?? null : lerLimite(d.por_minuto);
    if (porMinuto === undefined) throw new Erro('Chamadas por minuto: um número de 1 a 1000, ou vazio para não limitar.');
    if (!b && m === 'POST') { await q('insert into provedores (nome,tipo,url,chave,por_minuto) values ($1,$2,$3,$4,$5)', [nome, tipo, end, guardada, porMinuto]); return { ok: true }; }
    if (m === 'PUT') {
      // Se a URL mudar e nenhuma chave nova vier, a antiga é apagada: ela não pode ir para outro servidor.
      await q(`update provedores set nome=$2, chave=case when $5 then null else coalesce($4, case when url=$3 then chave end) end, url=$3, por_minuto=$6 where id=$1`,
        [id, nome, end, guardada, d.apagar_chave === true, porMinuto]);
      return { ok: true };
    }
  }
  throw new Erro('rota não encontrada', 404);
}

const logado = async (req: Request) => {
  const t = lerCookie(req.headers.get('cookie'));
  return !!t && !!(await um('select 1 from sessoes where token=$1 and expira>now()', [resumoToken(t)]));
};

async function abrirSessao() {
  const t = novoToken();
  await q('delete from sessoes where expira<=now()');
  await q(`insert into sessoes (token,expira) values ($1, now() + make_interval(days => $2))`, [resumoToken(t), DIAS]);
  return Response.json({ ok: true }, { headers: { 'set-cookie': cookie(t) } });
}

async function sessao(req: Request, b?: string): Promise<Response> {
  const resumo = await lerConfig<string | null>('senha', null);
  if (req.method === 'GET') return Response.json({ definida: !!resumo, logado: await logado(req) });
  if (req.method === 'DELETE') {
    const t = lerCookie(req.headers.get('cookie'));
    if (t) await q('delete from sessoes where token=$1', [resumoToken(t)]);
    return Response.json({ ok: true }, { headers: { 'set-cookie': cookie('', 0) } });
  }
  if (req.method !== 'POST') throw new Erro('rota não encontrada', 404);
  const d = await corpo(req);
  if (b === 'trocar' || !resumo) {
    if (b === 'trocar' && !(resumo && (await logado(req)))) throw new Erro('Entre primeiro.', 401);
    const nova = b === 'trocar' ? d.nova : d.senha;
    if (!senhaServe(nova)) throw new Erro('A senha precisa ter de 8 a 200 caracteres.');
    if (b === 'trocar' && !(await confere(d.atual, resumo!))) throw new Erro('A senha atual não confere.');
    // Na criação, só o primeiro vale.
    if (!resumo && !(await um("insert into config (chave,valor) values ('senha',$1) on conflict do nothing returning chave", [JSON.stringify(await resumir(nova))])))
      throw new Erro('A senha já foi criada. Atualize a página.', 409);
    if (resumo) await gravarConfig('senha', await resumir(nova));
    await q('delete from sessoes');
    return abrirSessao();
  }
  if (bloqueadoPor()) throw new Erro(`Muitas tentativas. Espere ${bloqueadoPor()} s.`, 429);
  contarErro(); // conta antes de conferir, para pedidos em paralelo não passarem do limite
  if (!(await confere(d.senha, resumo))) throw new Erro('Senha incorreta.', 401);
  zerarErros();
  return abrirSessao();
}

async function tratar(req: Request, ctx: { params: Promise<{ rota: string[] }> }) {
  try {
    const rota = (await ctx.params).rota;
    // Tudo o que é dado passa por aqui: sem sessão, só a própria entrada.
    if (rota[0] === 'sessao') return await sessao(req, rota[1]);
    if (!(await logado(req))) throw new Erro('Entre com a senha.', 401);
    const r = await rotear(req, rota);
    return r instanceof Response ? r : Response.json(r);
  } catch (e: any) {
    if (!(e instanceof Erro)) console.error(e);
    return Response.json({ erro: e instanceof Erro ? e.message : `Erro interno: ${e.message}` }, { status: e.status ?? 500 });
  }
}
export { tratar as GET, tratar as POST, tratar as PUT, tratar as PATCH, tratar as DELETE };
