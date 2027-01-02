'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

export async function api<T = any>(caminho: string, metodo = 'GET', corpo?: unknown): Promise<T> {
  const form = corpo instanceof FormData;
  const r = await fetch(`/api/${caminho}`, {
    method: metodo,
    headers: corpo && !form ? { 'content-type': 'application/json' } : undefined,
    body: form ? corpo : corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({ erro: `HTTP ${r.status}` }));
  if (r.status === 401 && location.pathname !== '/entrar') location.assign('/entrar');
  if (!r.ok) throw new Error(j.erro ?? `HTTP ${r.status}`);
  return j as T;
}

/** Busca e repete a cada `ms`, para a tela acompanhar o que acontece. */
export function useDados<T = any>(caminho: string, ms = 2000) {
  const [dados, setDados] = useState<T>();
  const [erro, setErro] = useState('');
  const atual = useRef(caminho);
  atual.current = caminho;
  const recarregar = useCallback(async () => {
    try {
      const j = await api<T>(caminho);
      if (atual.current === caminho) { setDados(j); setErro(''); }
    } catch (e: any) { setErro(e.message); }
  }, [caminho]);
  useEffect(() => {
    setDados(undefined);
    recarregar();
    const i = setInterval(recarregar, ms);
    return () => clearInterval(i);
  }, [recarregar, ms]);
  return { dados, erro, recarregar };
}

/** Executa uma ação e mostra o erro, se houver. */
export async function fazer(acao: () => Promise<unknown>, depois?: () => unknown) {
  try { await acao(); await depois?.(); } catch (e: any) { alert(e.message); }
}

/** Botão ☰ com a lista recolhida. Clicar fora ou Esc fecha (popover do navegador). */
export function Menu({ id, children }: { id: string; children: ReactNode }) {
  return (<>
    <button className="abre-menu" popoverTarget={id} aria-label="Abrir o menu">☰</button>
    <nav id={id} popover="auto" className="menu" onClick={(e) => {
      if (!(e.target as HTMLElement).closest('button,a')) return;
      e.currentTarget.hidePopover();
      if (e.detail) (document.activeElement as HTMLElement | null)?.blur(); // com o mouse, o foco no ☰ roubaria a tecla Espaço
    }}>{children}</nav>
  </>);
}

/** Estados de caso e tarefa, como aparecem na tela. */
export const ESTADOS: Record<string, string> = { concluido: 'concluído', rodando: 'em andamento', capturada: 'lida', nao_confere: 'não confere' };

export const Selo = ({ tipo, children }: { tipo: string; children?: ReactNode }) =>
  <span className={`selo ${tipo}`}>{children ?? ESTADOS[tipo] ?? tipo}</span>;

export const hora = (s?: string) => (s ? new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' }) : '—');

export const Link_ = ({ url }: { url: string }) =>
  /^https?:/.test(url)
    ? <a href={url} target="_blank" rel="noreferrer noopener" className="url">{url}</a>
    : <span className="url">material que você forneceu</span>;

export type Tarefa = {
  id: number; caso_id: number; caso: string; caso_estado: string; descricao: string; fila: string; estado: string;
  tentativas: number; erro?: string; resultado?: string; iniciada_em?: string; terminada_em?: string;
};

function duracao(t: Tarefa) {
  if (!t.iniciada_em) return '';
  const s = Math.max(0, Math.round(((t.terminada_em && t.estado !== 'rodando' ? +new Date(t.terminada_em) : Date.now()) - +new Date(t.iniciada_em)) / 1000));
  return s > 90 ? `${Math.floor(s / 60)}min ${s % 60}s` : `${s}s`;
}

export function TabelaTarefas({ tarefas, mostrarCaso, recarregar }: { tarefas: Tarefa[]; mostrarCaso?: boolean; recarregar: () => void }) {
  const acao = (id: number, a: string) => fazer(() => api(`tarefas/${id}/acao`, 'POST', { acao: a }), recarregar);
  const tabela = (lista: Tarefa[]) => (
    <div className="rolavel"><table>
      <thead><tr><th>Estado</th><th>Tarefa</th><th>Fila</th><th>Tempo</th><th></th></tr></thead>
      <tbody>
        {lista.map((t) => (
          <tr key={t.id} className={t.estado}>
            <td><Selo tipo={t.estado} />{t.estado === 'pendente' && t.caso_estado !== 'rodando' && <small> (caso {ESTADOS[t.caso_estado] ?? t.caso_estado})</small>}</td>
            <td>
              <div>{t.descricao}</div>
              {mostrarCaso && <small><a href={`/casos/${t.caso_id}`}>{t.caso}</a></small>}
              {t.resultado && <small className="bloco">{t.resultado}</small>}
              {t.erro && <small className="bloco erro">{t.erro}</small>}
            </td>
            <td><Selo tipo={t.fila}>{t.fila === 'ia' ? 'IA' : 'rede'}</Selo></td>
            <td className="nowrap">{duracao(t)}{t.tentativas > 1 && <small> · {t.tentativas}ª vez</small>}</td>
            <td className="nowrap">
              {t.estado === 'pendente' && <button onClick={() => acao(t.id, 'pausar')}>Pausar</button>}
              {t.estado === 'pausada' && <button onClick={() => acao(t.id, 'retomar')}>Retomar</button>}
              {['pendente', 'rodando', 'pausada'].includes(t.estado) && <button onClick={() => acao(t.id, 'cancelar')}>Cancelar</button>}
              {['falhou', 'cancelada', 'feita'].includes(t.estado) && <button onClick={() => acao(t.id, 'repetir')}>Repetir</button>}
            </td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
  const falhas = tarefas.filter((t) => t.estado === 'falhou'), prontas = tarefas.filter((t) => ['feita', 'cancelada'].includes(t.estado));
  const abertas = tarefas.filter((t) => !falhas.includes(t) && !prontas.includes(t));
  return (<>
    {abertas.length ? tabela(abertas) : <p className="vazio">Nada em andamento.</p>}
    {falhas.length > 0 && <details className="secao" open={mostrarCaso}><summary>Com falha ({falhas.length})</summary>{tabela(falhas)}</details>}
    {prontas.length > 0 && <details className="secao"><summary>Terminadas ({prontas.length})</summary>{tabela(prontas)}</details>}
  </>);
}
