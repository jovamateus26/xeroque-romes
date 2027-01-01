import { q, um } from './db';
import { nomesNovos, nomesDePessoa } from './pessoas';

/** Cria quem ainda falta no caso, a partir do entendimento e de quem os pontos citam. */
export async function sincronizarPessoas(casoId: number) {
  const nomes = await q<{ nome: string }>(`select jsonb_array_elements_text(coalesce(entendimento->'quem','[]')) nome from casos where id=$1
    union all select quem from pontos where caso_id=$1 and quem is not null and estado<>'descartado'
    union all select unnest(citados) from pontos where caso_id=$1 and estado<>'descartado'`, [casoId]);
  const atuais = await q<{ apelidos: string[] }>('select apelidos from pessoas where caso_id=$1', [casoId]);
  for (const n of nomesNovos(nomes.flatMap((x) => nomesDePessoa(x.nome)), atuais))
    await q('insert into pessoas (caso_id,nome,apelidos) values ($1,$2,array[$3]) on conflict do nothing', [casoId, n.nome.slice(0, 120), n.chave]);
}

/** Quem no banco tem o mesmo nome e ainda não foi recusado para esta pessoa do caso. */
const MESMO_NOME = `select b.id from banco_pessoas b where b.apelidos && p.apelidos and not ('banco:'||b.id)=any(p.recusados)
  and not coalesce(b.wikidata,'')=any(p.recusados) order by (b.foto is null), b.id limit 1`;

export async function pessoasDoCaso(casoId: number) {
  await sincronizarPessoas(casoId);
  return q(`select p.id,p.nome,p.apelidos,p.oculta,p.pos,p.banco_id,p.auto,p.buscada_em,p.busca_erro,p.candidata_info,
      (extract(epoch from b.foto_em)*1000)::bigint::text foto, b.ocupacao, b.dados,
      case when s.id is not null then jsonb_build_object('id',s.id,'nome',s.nome,'ocupacao',s.ocupacao,
        'foto',(extract(epoch from s.foto_em)*1000)::bigint::text) end sugestao
    from pessoas p left join banco_pessoas b on b.id=p.banco_id
    left join lateral (select * from banco_pessoas x where p.banco_id is null and x.id=(${MESMO_NOME})) s on true
    where p.caso_id=$1 order by p.id`, [casoId]);
}

/** Quem precisa de busca: sem foto, sem sugestão esperando resposta e não buscada nas últimas 24 h. */
export const paraBuscar = () => q<{ id: number }>(`select p.id from pessoas p left join banco_pessoas b on b.id=p.banco_id
  where not p.oculta and b.foto is null and p.candidata is null and (p.buscada_em is null or p.buscada_em < now() - interval '1 day')
    and (p.banco_id is not null or not exists (${MESMO_NOME}))`);

export async function vincular(pessoaId: number, bancoId: number, auto: boolean) {
  await q(`update banco_pessoas b set apelidos=(select array_agg(distinct a) from unnest(b.apelidos||p.apelidos) a)
    from pessoas p where p.id=$1 and b.id=$2`, [pessoaId, bancoId]);
  await q('update pessoas set banco_id=$2, auto=$3, busca_erro=null where id=$1', [pessoaId, bancoId, auto]);
}

/** A ficha do banco desta pessoa; cria uma se ainda não houver. */
export async function fichaDe(pessoaId: number): Promise<number> {
  const p = (await um('select banco_id,nome,apelidos from pessoas where id=$1', [pessoaId]))!;
  if (p.banco_id) return p.banco_id;
  const b = (await um('insert into banco_pessoas (nome,apelidos) values ($1,$2) returning id', [p.nome, p.apelidos]))!;
  await vincular(pessoaId, b.id, false);
  return b.id;
}

/** "Não é essa pessoa": desfaz o vínculo (ou a sugestão) e não volta a propor a mesma. */
export async function recusar(pessoaId: number, bancoId: number) {
  const b = await um('select wikidata from banco_pessoas where id=$1', [bancoId]);
  await q(`update pessoas set recusados=recusados||$2::text[], banco_id=nullif(banco_id,$3), auto=false, buscada_em=null where id=$1`,
    [pessoaId, [`banco:${bancoId}`, ...(b?.wikidata ? [b.wikidata] : [])], bancoId]);
  // Ficha que ninguém mais usa e que veio só da busca automática não fica no banco.
  await q(`delete from banco_pessoas where id=$1 and automatica and not exists (select 1 from pessoas where banco_id=$1)`, [bancoId]);
  // Se tem algo seu, fica: saem só os dados de quem não era.
  await q(`update banco_pessoas set wikidata=null, ocupacao=null, dados=dados-'{descricao,nascimento,morte,paises,site,wikipedia}'::text[]
    where id=$1 and wikidata is not null and not exists (select 1 from pessoas where banco_id=$1)`, [bancoId]);
}
