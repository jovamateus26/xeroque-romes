import pg from 'pg';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cifrar } from './segredo';

const g = globalThis as unknown as { _pool?: pg.Pool; _pronto?: Promise<void> };

export const pool = (g._pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 8 }));

/** Cria o esquema e os provedores padrão. Seguro para rodar várias vezes e em paralelo. */
export function preparar(): Promise<void> {
  return (g._pronto ??= migrar().catch((e) => { g._pronto = undefined; throw e; }));
}

async function migrar() {
  const c = await pool.connect();
  try {
    await c.query('select pg_advisory_lock(1)');
    await c.query(readFileSync(join(process.cwd(), 'src/lib/schema.sql'), 'utf8'));
    // Chaves salvas antes da criptografia são cifradas aqui, uma vez.
    for (const x of (await c.query("select id,chave from provedores where chave<>'' and chave not like 'v1:%'")).rows)
      await c.query('update provedores set chave=$2 where id=$1', [x.id, cifrar(x.chave)]);
    const { rows } = await c.query('select count(*)::int as n from provedores');
    if (rows[0].n === 0) {
      const p = await c.query("insert into provedores (nome,tipo,url) values ('Ollama local','ollama',$1) returning id",
        [process.env.OLLAMA_URL || 'http://ollama:11434']);
      const id = p.rows[0].id;
      await c.query(`insert into modelos_tarefa (papel,provedor_id,modelo) values
        ('decidir',$1,'granite4:350m'),('resumir',$1,'granite4:350m'),('imagem',$1,'qwen3.5:0.8b')
        on conflict do nothing`, [id]);
    }
    // Etapas que vieram depois: começam no melhor modelo pequeno já autorizado; dá para trocar na tela.
    await c.query(`insert into modelos_tarefa (papel,provedor_id,modelo)
      select p.papel, m.provedor_id, 'qwen3.5:0.8b' from modelos_tarefa m, (values ('entender'),('julgar')) p(papel)
      where m.papel='imagem' on conflict do nothing`);
  } finally {
    await c.query('select pg_advisory_unlock(1)').catch(() => {});
    c.release();
  }
}

export async function q<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  await preparar();
  return (await pool.query(sql, params as any[])).rows as T[];
}
export async function um<T = any>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(sql, params))[0];
}

export async function lerConfig<T>(chave: string, padrao: T): Promise<T> {
  const r = await um('select valor from config where chave=$1', [chave]);
  return r ? (r.valor as T) : padrao;
}
export async function gravarConfig(chave: string, valor: unknown) {
  await q('insert into config (chave,valor) values ($1,$2) on conflict (chave) do update set valor=$2',
    [chave, JSON.stringify(valor)]);
}

export async function decidiu(d: {
  casoId?: number | null; tarefaId?: number; quem: 'codigo' | 'ia' | 'voce'; acao: string; motivo?: string;
  modelo?: string; entrada?: unknown; saida?: unknown; ms?: number; doCache?: boolean;
}) {
  await q(`insert into decisoes (caso_id,tarefa_id,quem,acao,motivo,modelo,entrada,saida,ms,do_cache)
           values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [d.casoId ?? null, d.tarefaId ?? null, d.quem, d.acao, d.motivo ?? null, d.modelo ?? null,
     d.entrada === undefined ? null : JSON.stringify(d.entrada),
     d.saida === undefined ? null : JSON.stringify(d.saida), d.ms ?? null, d.doCache ?? false]);
}
