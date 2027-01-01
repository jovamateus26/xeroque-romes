import { um } from './db';

/** Espera a vez no provedor. A vaga fica no banco, então vale para o app e o trabalhador juntos. */
export async function esperarVez(id: number, sinal: AbortSignal) {
  // Reserva a próxima vaga e empurra a seguinte 60/por_minuto segundos: as chamadas saem espaçadas, sem rajada.
  const r = await um(`update provedores set proxima_vaga = greatest(coalesce(proxima_vaga, now()), now()) + make_interval(secs => 60.0 / por_minuto)
    where id=$1 and por_minuto is not null
    returning extract(epoch from proxima_vaga - make_interval(secs => 60.0 / por_minuto) - now())::float8 as segundos`, [id]);
  if (r && r.segundos > 0) await dormir(r.segundos * 1000, sinal);
}

export const dormir = (ms: number, sinal: AbortSignal) => new Promise<void>((ok, falha) => {
  if (sinal.aborted) return falha(sinal.reason);
  const parar = () => { clearTimeout(t); falha(sinal.reason); };
  const t = setTimeout(() => { sinal.removeEventListener('abort', parar); ok(); }, ms);
  sinal.addEventListener('abort', parar, { once: true });
});

/** Campo da tela: vazio = sem limite. Devolve undefined se o valor não serve. */
export function lerLimite(v: unknown): number | null | undefined {
  const s = String(v ?? '').trim(), n = Number(s);
  return !s ? null : Number.isInteger(n) && n >= 1 && n <= 1000 ? n : undefined;
}
