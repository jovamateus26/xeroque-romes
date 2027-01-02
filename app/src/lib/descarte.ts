/** Descarte pelo prazo de guarda (ESTUDO-INVESTIGACAO.md, seção 5.1). Não tem volta e nunca é automático. */
import { pool, preparar } from './db';

/**
 * Apaga o caso e tudo o que é dele, inclusive o que ficaria para trás: respostas guardadas da IA e fichas
 * do banco que só ele usava. Fica um registro sem dado pessoal.
 */
export async function descartar(casoId: number) {
  await preparar();
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query(`insert into descartes (caso_id,guardar_ate,paginas,pontos,relatorios)
      select id, ficha->>'guardar_ate', (select count(*) from capturas where caso_id=$1), (select count(*) from pontos where caso_id=$1),
        array(select sha256 from relatorios where caso_id=$1 order by id) from casos where id=$1`, [casoId]);
    await c.query(`delete from cache_ia where resposta in (select saida from decisoes where caso_id=$1 and quem='ia' and saida is not null)`, [casoId]);
    await c.query(`delete from banco_pessoas b where exists (select 1 from pessoas where banco_id=b.id and caso_id=$1)
      and not exists (select 1 from pessoas where banco_id=b.id and caso_id<>$1)`, [casoId]);
    await c.query('delete from casos where id=$1', [casoId]);
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally { c.release(); }
}
