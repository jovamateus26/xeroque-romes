'use client';
/** O que a tela sabe de um ponto e o cartão rasgado que o mostra. */
import type { ReactNode } from 'react';
import { api, fazer, Link_ } from './base';
import { arrumar, siteDe, usados, type PontoB } from '../../lib/linhas';

export type Ponto = PontoB & {
  camada: number; texto: string; titulo: string | null; sobre: string; citacao: string | null; apoios: any[];
  leituras: { titulo: string; texto: string }[] | null; leitura: number; pos: { x: number; y: number } | null; criado_por: string; aberto: boolean; repete: boolean; sob: number | null; caso_id: number;
  linha: number | null; e_linha: boolean; linhaDe: number | null; membros: number[]; guardados: number; abriveis: number; oculto: boolean; cortado: boolean;
};

export function montarPontos(dados: any): Ponto[] {
  return arrumar(dados.pontos.map((p: any) => ({
    ...p, apoios: dados.apoios.filter((a: any) => a.ponto_id === p.id),
    bases: dados.elos.filter((e: any) => e.para === p.id).map((e: any) => e.de),
  }))) as any;
}

export const nomeDe = (p: Ponto) => p.titulo || p.quem || (p.texto ? p.texto.split(/\s+/).slice(0, 3).join(' ') + '…' : 'deduzindo…');

export function Papel({ titulo, fechar, children }: { titulo: ReactNode; fechar?: () => void; children: ReactNode }) {
  return (
    <div className="papel">
      <div className="papel-titulo"><span>{titulo}</span>{fechar && <button onClick={fechar} aria-label="Fechar">✕</button>}</div>
      <div className="papel-corpo">{children}</div>
    </div>
  );
}

export function CartaoPonto({ p, todos, busca, recarregar, escolher, fechar }: {
  p: Ponto; todos: Ponto[]; busca?: { etapa: string; repetidos: number[] }; recarregar: () => void; escolher: (id: number) => void; fechar?: () => void;
}) {
  const mudar = (d: object) => fazer(() => api(`pontos/${p.id}`, 'PATCH', d), recarregar);
  const deducao = p.tipo === 'deducao';
  const sites = [...new Set(p.apoios.map((a) => siteDe(a.url)))];
  const fonte = p.apoios.find((a) => /^https?:/.test(a.url)) ?? p.apoios[0];
  const bases = p.bases.map((b) => todos.find((x) => x.id === b)).filter(Boolean) as Ponto[];
  const origem = todos.find((x) => x.id === p.sob);
  const grupo = p.tipo === 'linha';
  const contados = new Set(usados(todos).map((x) => x.id));
  const dentro = p.membros.filter((m) => contados.has(m)).length;
  const escondidos = p.guardados;
  const repetidos = ((busca?.repetidos ?? []) as number[]).map((i) => todos.find((x) => x.id === i)).filter(Boolean) as Ponto[];
  const abrir = !deducao && (escondidos > 0 || (p.aberto && p.abriveis > 0)) && <button onClick={() => mudar({ aberto: !p.aberto })}>{p.aberto ? 'Fechar o ramo' : `Abrir o ramo (${escondidos})`}</button>;
  return (
    <Papel titulo={nomeDe(p)} fechar={fechar}>
      <p>{p.texto || 'A IA está deduzindo…'}</p>
      {p.citacao && <p className="citacao">“{p.citacao}”</p>}
      {(p.quem || p.tipo === 'fala') && <p className="miudo">Quem: <strong>{p.quem ?? 'não identificado'}</strong> {p.quem && (p.quem_confirmado ? '(confirmado por você)' : '(não confirmado)')}{' '}
        <button className="elo" onClick={() => { const q = prompt('Quem disse?', p.quem ?? ''); if (q !== null) mudar({ quem: q, quem_confirmado: false }); }}>corrigir</button>
        {p.quem && <button className="elo" onClick={() => mudar({ quem_confirmado: !p.quem_confirmado })}>{p.quem_confirmado ? 'desconfirmar' : 'confirmar'}</button>}</p>}
      {!deducao && !grupo && fonte && <p className="miudo">Fonte: {/^https?:/.test(fonte.url) ? <a href={fonte.url} target="_blank" rel="noreferrer noopener">{siteDe(fonte.url)}</a> : 'material seu'}
        {fonte.publicado_em ? ` · ${String(fonte.publicado_em).slice(0, 10)}` : ''}{sites.length > 1 ? ` · mais ${sites.length - 1} site(s)` : ''}</p>}
      {!deducao && origem && <p className="miudo">Nasceu de: <button className="elo" onClick={() => escolher(origem.id)}>{nomeDe(origem)}</button></p>}
      {p.membros.length > 0 && <p className="miudo">{p.membros.length} ponto(s) nasceram dele, {dentro} contando.</p>}
      {deducao && <div className="miudo">{p.criado_por === 'voce' ? 'Ligada por você a partir de:' : p.estado === 'confirmado' ? 'Sugerida e confirmada, a partir de:' : 'Sugestão não confirmada, a partir de:'}
        {bases.map((b) => <div key={b.id} className="base">
          <button className="elo" onClick={() => escolher(b.id)}>{nomeDe(b)}</button>
          <button className="elo" onClick={() => fazer(() => api(`casos/${p.caso_id}/soltar`, 'POST', { de: b.id, para: p.id }), recarregar)}>desfazer ligação</button>
        </div>)}</div>}
      <p className="miudo">{(grupo ? dentro > 0 && p.ativo : contados.has(p.id)) ? 'Conta para a conclusão.' : p.cortado ? 'Não conta: algo acima, no mesmo ramo, está desligado.' : 'Não conta para a conclusão.'}</p>
      {busca && busca.etapa !== 'fim' && <p className="miudo">Aprofundando…</p>}
      {repetidos.length > 0 && <div className="miudo">A última busca também achou o que já estava em outro ponto (não foi duplicado):
        {repetidos.map((x) => <div key={x.id} className="base"><button className="elo" onClick={() => { if (x.oculto) fazer(() => api(`pontos/${x.id}`, 'PATCH', { revelar: true }), recarregar); escolher(x.id); }}>{nomeDe(x)}</button></div>)}</div>}
      <div className="acoes">
        {(p.leituras?.length ?? 0) > 1 && <button onClick={() => mudar({ leitura: p.leitura ? 0 : 1 })}>◐ ler de outro jeito</button>}
        {abrir}
        {!grupo && p.estado !== 'confirmado' && <button onClick={() => mudar({ estado: 'confirmado' })}>Confirmar</button>}
        {!grupo && (p.estado !== 'descartado' ? <button onClick={() => mudar({ estado: 'descartado' })}>{deducao && p.criado_por === 'voce' ? 'Apagar dedução' : 'Descartar'}</button>
          : <button onClick={() => mudar({ estado: 'sugerido' })}>Recuperar</button>)}
        <button onClick={() => mudar({ ativo: !p.ativo })}>{p.ativo ? (p.membros.length ? 'Desligar o ramo' : 'Desligar') : 'Ligar de novo'}</button>
        {!deducao && !p.e_linha && p.estado !== 'descartado' && <button onClick={() => mudar({ promover: true })}>Criar linha de investigação</button>}
        {!deducao && !grupo && p.e_linha && <button onClick={() => mudar({ promover: false })}>Voltar a informação</button>}
        {!deducao && p.estado !== 'descartado' && <button onClick={() => fazer(() => api(`pontos/${p.id}/aprofundar`, 'POST'), recarregar)}>Aprofundar (busca, usa a IA)</button>}
        {deducao && <button onClick={() => mudar({ refazer: true })}>Refazer texto</button>}
      </div>
      {p.apoios.length > 0 && <details>
        <summary>{p.apoios.length} trecho(s): {sites.slice(0, 3).join(', ')}{sites.length > 3 ? '…' : ''}</summary>
        {p.apoios.map((a: any) => <div key={a.trecho_id}><Link_ url={a.url} />{a.repete ? <small> · repete {a.repete}</small> : null}<blockquote>{a.texto}</blockquote></div>)}
      </details>}
    </Papel>
  );
}
