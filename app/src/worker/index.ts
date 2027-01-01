import { Worker } from 'bullmq';
import { q, um, preparar, decidiu, gravarConfig } from '../lib/db';
import { conexao, filas, reenfileirar, enfileirar, pausaGeral, type Fila } from '../lib/filas';
import { executar, avancar } from '../lib/pipeline';
import { ErroProvedor } from '../lib/ia';
import { iniciarFotos } from '../lib/fotos';

async function processar(tarefaId: number) {
  if (await pausaGeral()) return;
  // Só quem consegue passar de "pendente" para "rodando" executa: evita trabalho em dobro.
  const t = await um(`update tarefas t set estado='rodando', tentativas=tentativas+1, iniciada_em=now(), terminada_em=null, erro=null
    from casos c where t.id=$1 and t.estado='pendente' and c.id=t.caso_id and c.estado='rodando' returning t.*`, [tarefaId]);
  if (!t) return;
  const abortar = new AbortController();
  const vigia = setInterval(async () => {
    const e = await um('select estado from tarefas where id=$1', [t.id]).catch(() => undefined);
    if (!e || e.estado !== 'rodando') abortar.abort();
  }, 1000);
  try {
    const resultado = await executar(t, abortar.signal);
    await q("update tarefas set estado='feita', resultado=$2, terminada_em=now() where id=$1 and estado='rodando'", [t.id, resultado]);
  } catch (e: any) {
    if (!abortar.signal.aborted && e instanceof ErroProvedor) {
      // Repetir não adianta: o caso para, a tarefa volta para a fila e a tela mostra o motivo.
      await q("update tarefas set estado='pendente', erro=$2, iniciada_em=null where id=$1 and estado='rodando'", [t.id, e.message]);
      await q("update casos set estado='pausado', aviso=$2 where id=$1", [t.caso_id, e.message]);
      await decidiu({ casoId: t.caso_id, tarefaId: t.id, quem: 'codigo', acao: 'pausar o caso: o provedor de IA recusou', motivo: e.message.slice(0, 300) });
    } else if (!abortar.signal.aborted) {
      const erro = String(e.cause?.message ?? e.message).slice(0, 500);
      // Uma repetição automática para falhas de busca; o resto espera você mandar repetir.
      const repetir = t.tipo === 'buscar' && t.tentativas < 2;
      const r = await um(`update tarefas set estado=$2, erro=$3, terminada_em=now() where id=$1 and estado='rodando' returning id,fila,prioridade,tentativas`,
        [t.id, repetir ? 'pendente' : 'falhou', erro]);
      if (r && repetir) setTimeout(() => enfileirar(r).catch(console.error), 10_000);
      console.error(`tarefa ${t.id} (${t.tipo}): ${erro}`);
    }
  } finally {
    clearInterval(vigia);
    await avancar(t.caso_id).catch((e) => console.error('avancar', e));
  }
}

async function iniciar() {
  await preparar();
  const presas = await q("update tarefas set estado='pendente' where estado='rodando' returning id,caso_id");
  for (const p of presas)
    await decidiu({ casoId: p.caso_id, tarefaId: p.id, quem: 'codigo', acao: 'devolver à fila', motivo: 'o trabalhador reiniciou com a tarefa em andamento' });
  // O Redis pode estar vazio ou desatualizado: reconstrói as filas a partir do Postgres.
  for (const f of Object.values(filas())) await f.obliterate({ force: true });
  console.log(`filas reconstruídas: ${await reenfileirar()} tarefa(s) pendente(s), ${presas.length} recuperada(s)`);
  const concorrencia: Record<Fila, number> = { rede: 2, ia: 1 };
  const workers = (['rede', 'ia'] as Fila[]).map((nome) =>
    new Worker(nome, async (job) => processar(job.data.tarefaId), { connection: conexao(), concurrency: concorrencia[nome] })
      .on('error', (e) => console.error(nome, e.message)));
  workers.push(await iniciarFotos());
  const batida = async () => {
    await gravarConfig('trabalhador_visto', Date.now());
    await reenfileirar();
    if (!(await pausaGeral()))
      for (const c of await q("select id from casos where estado='rodando'")) await avancar(c.id);
  };
  await batida();
  setInterval(() => batida().catch((e) => console.error('batida', e.message)), 5000);
  for (const s of ['SIGTERM', 'SIGINT'] as const)
    process.on(s, async () => { await Promise.all(workers.map((w) => w.close(true))); process.exit(0); });
}

iniciar().catch((e) => { console.error(e); process.exit(1); });
