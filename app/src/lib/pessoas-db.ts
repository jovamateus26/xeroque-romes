import { q } from './db';
import { nomesNovos } from './pessoas';

/** Cria quem ainda falta e devolve as pessoas do caso, sem os bytes da foto. */
export async function pessoasDoCaso(casoId: number, nomes: string[]) {
  const ler = () => q(`select id,nome,apelidos,oculta,pos,(extract(epoch from foto_em)*1000)::bigint::text foto
    from pessoas where caso_id=$1 order by id`, [casoId]);
  const atuais = await ler();
  const novos = nomesNovos(nomes, atuais as { apelidos: string[] }[]);
  if (!novos.length) return atuais;
  for (const n of novos)
    await q('insert into pessoas (caso_id,nome,apelidos) values ($1,$2,array[$3]) on conflict do nothing', [casoId, n.nome.slice(0, 120), n.chave]);
  return ler();
}
