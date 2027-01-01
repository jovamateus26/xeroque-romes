import { Queue } from 'bullmq';
import { q, um, lerConfig } from './db';

export type Fila = 'rede' | 'ia';
export const conexao = () => {
  const u = new URL(process.env.REDIS_URL || 'redis://redis:6379');
  return { host: u.hostname, port: Number(u.port || 6379), maxRetriesPerRequest: null };
};

const g = globalThis as unknown as { _filas?: Record<Fila, Queue> };
export function filas(): Record<Fila, Queue> {
  return (g._filas ??= {
    rede: new Queue('rede', { connection: conexao() }),
    ia: new Queue('ia', { connection: conexao() }),
  });
}

/** O Postgres é a fonte da verdade; o Redis só guarda a vez de cada tarefa. */
export async function enfileirar(t: { id: number; fila: Fila; prioridade: number; tentativas?: number }) {
  await filas()[t.fila].add('tarefa', { tarefaId: t.id },
    { jobId: `t-${t.id}-${t.tentativas ?? 0}`, priority: t.prioridade, removeOnComplete: true, removeOnFail: true, attempts: 1 });
}

export const pausaGeral = () => lerConfig<boolean>('pausado_geral', false);

/** Reenfileira o que está pendente no banco (depois de reiniciar, retomar ou repetir). */
export async function reenfileirar(casoId?: number) {
  if (await pausaGeral()) return 0;
  const pendentes = await q(`select t.id,t.fila,t.prioridade,t.tentativas from tarefas t join casos c on c.id=t.caso_id
    where t.estado='pendente' and c.estado='rodando' and ($1::int is null or c.id=$1) order by t.prioridade,t.id`,
    [casoId ?? null]);
  for (const t of pendentes) await enfileirar(t);
  return pendentes.length;
}

export async function criarTarefa(n: {
  casoId: number; tipo: string; fila: Fila; descricao: string; chave: string;
  entrada?: object; prioridade?: number; origemId?: number;
}): Promise<number | null> {
  const t = await um(`insert into tarefas (caso_id,tipo,fila,descricao,chave_unica,entrada,prioridade,origem_id)
      values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (caso_id,chave_unica) do nothing returning id,fila,prioridade`,
    [n.casoId, n.tipo, n.fila, n.descricao.slice(0, 300), n.chave.slice(0, 500),
     JSON.stringify(n.entrada ?? {}), n.prioridade ?? 10, n.origemId ?? null]);
  if (!t) return null;
  const c = await um('select estado from casos where id=$1', [n.casoId]);
  if (c?.estado === 'rodando' && !(await pausaGeral())) await enfileirar(t);
  return t.id;
}
