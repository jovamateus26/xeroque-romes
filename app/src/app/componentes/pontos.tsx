'use client';
/** O que a tela sabe de um ponto e o cartão rasgado que o mostra. */
import { useState } from 'react';
import type { ReactNode } from 'react';
import { api, fazer, Link_ } from './base';
import { arrumar, siteDe, usados, type PontoB } from '../../lib/linhas';
import { TIPOS, dataPorExtenso } from '../../lib/tempo';
import { RELACOES } from '../../lib/relacoes';
import { checar, COMO_SABE, CONTEUDO, FONTE } from '../../lib/checagem';

export type Ponto = PontoB & {
  camada: number; texto: string; titulo: string | null; sobre: string; citacao: string | null; apoios: any[];
  leituras: { titulo: string; texto: string }[] | null; leitura: number; pos: { x: number; y: number } | null; criado_por: string; aberto: boolean; repete: boolean; sob: number | null; caso_id: number;
  categoria: string | null; data_fato: string | null; data_prova: string | null; nota_fonte: string | null; nota_conteudo: number | null; contradiz: { id: number; citacao: string }[]; relacoes: { id: number; de: number; para: number; tipo: string; citacao: string | null; desde: string | null; confirmada: boolean; criado_por: string }[];
  linha: number | null; e_linha: boolean; linhaDe: number | null; membros: number[]; guardados: number; abriveis: number; oculto: boolean; cortado: boolean;
};

export function montarPontos(dados: any): Ponto[] {
  return arrumar(dados.pontos.map((p: any) => ({
    ...p, apoios: dados.apoios.filter((a: any) => a.ponto_id === p.id),
    bases: dados.elos.filter((e: any) => e.para === p.id).map((e: any) => e.de),
    relacoes: (dados.relacoes ?? []).filter((r: any) => r.de === p.id || r.para === p.id),
    contradiz: (dados.relacoes ?? []).flatMap((r: any) => r.tipo !== 'contradiz' ? [] : r.de === p.id ? [{ id: r.para, citacao: r.citacao }]
      : r.para === p.id ? [{ id: r.de, citacao: r.citacao }] : []),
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
      {deducao && <div className="miudo">{p.criado_por === 'voce' ? 'Ligada por você a partir de:' : p.estado === 'confirmado' ? 'Sugerida e confirmada, a partir de:' : 'Sugestão não confirmada, a partir de:'}
        {bases.map((b) => <div key={b.id} className="base">
          <button className="elo" onClick={() => escolher(b.id)}>{nomeDe(b)}</button>
          <button className="elo" onClick={() => fazer(() => api(`casos/${p.caso_id}/soltar`, 'POST', { de: b.id, para: p.id }), recarregar)}>desfazer ligação</button>
        </div>)}</div>}
      <p className="miudo">{(grupo ? dentro > 0 && p.ativo : contados.has(p.id)) ? 'Conta para a conclusão.' : p.cortado ? 'Não conta: algo acima, no mesmo ramo, está desligado.' : 'Não conta para a conclusão.'}</p>
      {busca && busca.etapa !== 'fim' && <p className="miudo">Aprofundando…</p>}
      {!grupo && <Prints apoios={p.apoios as any[]} recarregar={recarregar} />}
      <div className="acoes">
        {deducao && p.estado === 'sugerido' && <button className="forte" onClick={() => mudar({ estado: 'confirmado' })}>Confirmar</button>}
        {!deducao && p.estado !== 'descartado' && <button className="forte" title="Faz uma busca nova e usa a IA" onClick={() => fazer(() => api(`pontos/${p.id}/aprofundar`, 'POST'), recarregar)}>Aprofundar</button>}
        {p.estado === 'descartado' && <button className="forte" onClick={() => mudar({ estado: 'sugerido' })}>Recuperar</button>}
        {abrir}
        <button onClick={() => mudar({ ativo: !p.ativo })}>{p.ativo ? (p.membros.length ? 'Desligar o ramo' : 'Desligar') : 'Ligar de novo'}</button>
      </div>
      {p.apoios.length > 0 && <details name="secao">
        <summary>Trechos ({p.apoios.length}): {sites.slice(0, 3).join(', ')}{sites.length > 3 ? '…' : ''}</summary>
        {p.apoios.map((a: any) => <div key={a.trecho_id}><Link_ url={a.url} />{a.repete ? <small> · repete {a.repete}</small> : null}<blockquote>{a.texto}</blockquote></div>)}
      </details>}
      {!deducao && !grupo && p.apoios.length > 0 && <Checagem p={p} todos={todos} mudar={mudar} escolher={escolher} />}
      {!grupo && <Relacoes p={p} todos={todos} recarregar={recarregar} escolher={escolher} />}
      <details name="secao"><summary>Detalhes e mais ações</summary>
      {!deducao && !grupo && <p className="miudo">
        <label>Tipo{' '}<select value={p.categoria ?? ''} onChange={(e) => mudar({ categoria: e.target.value })}>
          <option value="">não definido</option>
          {Object.entries(TIPOS).map(([k, [i, nome]]) => <option key={k} value={k}>{i} {nome}</option>)}</select></label>
        {' · '}Data do fato: <strong>{p.data_fato ? dataPorExtenso(p.data_fato) : 'não definida'}</strong>{' '}
        <button className="elo" onClick={() => { const v = prompt('Quando o fato aconteceu? (2026, 03/2026 ou 15/03/2026)', p.data_fato ? dataPorExtenso(p.data_fato) : ''); if (v !== null) mudar({ data_fato: v }); }}>corrigir</button>
        {p.data_prova && <> (sugerida pela IA: <i>“{p.data_prova}”</i>)</>}</p>}
      {!deducao && origem && <p className="miudo">Nasceu de: <button className="elo" onClick={() => escolher(origem.id)}>{nomeDe(origem)}</button></p>}
      {p.membros.length > 0 && <p className="miudo">{p.membros.length} ponto(s) nasceram dele, {dentro} contando.</p>}
      {repetidos.length > 0 && <div className="miudo">A última busca também achou o que já estava em outro ponto (não foi duplicado):
        {repetidos.map((x) => <div key={x.id} className="base"><button className="elo" onClick={() => { if (x.oculto) fazer(() => api(`pontos/${x.id}`, 'PATCH', { revelar: true }), recarregar); escolher(x.id); }}>{nomeDe(x)}</button></div>)}</div>}
      <div className="acoes">
        {(p.leituras?.length ?? 0) > 1 && <button onClick={() => mudar({ leitura: p.leitura ? 0 : 1 })}>Ler de outro jeito</button>}
        {!deducao && !grupo && p.estado !== 'confirmado' && <button onClick={() => mudar({ estado: 'confirmado' })}>Confirmar</button>}
        {!deducao && !p.e_linha && p.estado !== 'descartado' && <button onClick={() => mudar({ promover: true })}>Criar linha de investigação</button>}
        {!deducao && !grupo && p.e_linha && <button onClick={() => mudar({ promover: false })}>Voltar a informação</button>}
        {deducao && <button onClick={() => mudar({ refazer: true })}>Refazer texto</button>}
        {!grupo && p.estado !== 'descartado' && <button onClick={() => mudar({ estado: 'descartado' })}>{deducao && p.criado_por === 'voce' ? 'Apagar dedução' : 'Descartar'}</button>}
      </div></details>
    </Papel>
  );
}

/** Miniatura de cada página que comprova o ponto; sem print, o botão tira um agora. */
function Prints({ apoios, recarregar }: { apoios: any[]; recarregar: () => void }) {
  const [tirando, setTirando] = useState(0);
  const paginas = [...new Map(apoios.filter((a) => a.ferramenta?.includes('readability')).map((a) => [a.captura_id, a])).values()];
  if (!paginas.length) return null;
  return (
    <div className="prints">
      {paginas.map((a) => a.print_em
        ? <a key={a.captura_id} href={`/api/capturas/${a.captura_id}/print`} target="_blank" rel="noreferrer" title={`Print de ${siteDe(a.url_final)}, tirado em ${new Date(a.print_em).toLocaleString('pt-BR')}`}>
            <img src={`/api/capturas/${a.captura_id}/print`} alt={`Print da página de ${siteDe(a.url_final)}`} loading="lazy" /></a>
        : <button key={a.captura_id} className="elo" disabled={!!tirando}
            onClick={async () => { setTirando(a.captura_id); await fazer(() => api(`capturas/${a.captura_id}/print`, 'POST'), recarregar); setTirando(0); }}>
            {tirando === a.captura_id ? 'Tirando o print…' : `tirar print de ${siteDe(a.url_final)}`}</button>)}
    </div>
  );
}

function Checagem({ p, todos, mudar, escolher }: { p: Ponto; todos: Ponto[]; mudar: (d: object) => void; escolher: (id: number) => void }) {
  // Contradição com ponto descartado não pesa.
  const contra = p.contradiz.map((k) => ({ ...k, outro: todos.find((x) => x.id === k.id && x.estado !== 'descartado') })).filter((k) => k.outro);
  const c = checar(p.apoios, contra.length > 0);
  const [nota, motivo] = c.sugestao;
  return (
    <details name="secao">
      <summary>Checagem: {p.nota_fonte ?? 'F'}{p.nota_conteudo ?? 6}{contra.length ? ` · ${contra.length} contradição(ões)` : c.alertas.length ? ` · ${c.alertas.length} alerta(s)` : ''}</summary>
      <p className="miudo">{c.fontes} fonte(s) independente(s){c.primeira ? ` · mais antiga: ${c.primeira}` : ''}{c.autores.length ? ` · autor: ${c.autores.slice(0, 3).join(', ')}` : ''}</p>
      {(p.apoios as any[]).filter((a) => a.como_sabe).map((a) => <p key={a.trecho_id} className="miudo"><strong>{siteDe(a.url)}</strong> {COMO_SABE[a.como_sabe]}{a.como_prova ? <>: <i>“{a.como_prova}”</i></> : null}</p>)}
      {c.alertas.map((x) => <p key={x} className="alerta">{x}</p>)}
      {contra.map((k) => <p key={k.id} className="alerta">Contradiz <button className="elo" onClick={() => escolher(k.id)}>{nomeDe(k.outro!)}</button>: {k.citacao ? <i>“{k.citacao}”</i> : 'marcado por você'}</p>)}
      <p className="miudo">Sugestão para o conteúdo: <strong>{nota}, {CONTEUDO[nota]}</strong> ({motivo}).{' '}
        {p.nota_conteudo !== nota && <button className="elo" onClick={() => mudar({ nota_conteudo: nota })}>aceitar</button>}</p>
      <label className="miudo">Fonte{' '}
        <select value={p.nota_fonte ?? 'F'} onChange={(e) => mudar({ nota_fonte: e.target.value })}>
          {Object.entries(FONTE).map(([k, v]) => <option key={k} value={k}>{k}: {v}</option>)}</select></label>
      <label className="miudo">Conteúdo{' '}
        <select value={p.nota_conteudo ?? 6} onChange={(e) => mudar({ nota_conteudo: Number(e.target.value) })}>
          {Object.entries(CONTEUDO).map(([k, v]) => <option key={k} value={k}>{k}: {v}</option>)}</select></label>
    </details>
  );
}

function Relacoes({ p, todos, recarregar, escolher }: { p: Ponto; todos: Ponto[]; recarregar: () => void; escolher: (id: number) => void }) {
  const outros = todos.filter((x) => x.id !== p.id && x.tipo !== 'linha' && x.tipo !== 'deducao' && x.estado !== 'descartado');
  const nome = (id: number) => { const x = todos.find((y) => y.id === id); return id === p.id ? 'este ponto'
    : x ? <button type="button" className="elo" onClick={() => { if (x.oculto) fazer(() => api(`pontos/${x.id}`, 'PATCH', { revelar: true }), recarregar); escolher(x.id); }}>{nomeDe(x)}</button> : '?'; };
  return (
    <details name="secao">
      <summary>Relações ({p.relacoes.length})</summary>
      {p.relacoes.map((r) => <div key={r.id} className="miudo">
        {nome(r.de)} <strong>{RELACOES[r.tipo] ?? r.tipo}</strong> {nome(r.para)}{r.desde ? ` (desde ${dataPorExtenso(r.desde)})` : ''}
        {r.citacao && <> <i>“{r.citacao}”</i></>}{r.criado_por === 'ia' ? ' · sugerida pela IA' : ''}
        <button type="button" className="elo" onClick={() => fazer(() => api(`relacoes/${r.id}`, 'PATCH', { confirmada: !r.confirmada }), recarregar)}>{r.confirmada ? 'desconfirmar' : 'confirmar'}</button>
        <button type="button" className="elo" onClick={() => fazer(() => api(`relacoes/${r.id}`, 'DELETE'), recarregar)}>apagar</button>
      </div>)}
      <form className="miudo" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; fazer(() => api(`pontos/${p.id}/relacoes`, 'POST', Object.fromEntries(new FormData(f))), () => { f.reset(); recarregar(); }); }}>
        Este ponto{' '}
        <select name="tipo" aria-label="Tipo de relação">{Object.entries(RELACOES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>{' '}
        <select name="para" aria-label="Outro ponto" required defaultValue=""><option value="" disabled>escolha o ponto…</option>{outros.map((x) => <option key={x.id} value={x.id}>{nomeDe(x)}</option>)}</select>{' '}
        <input name="desde" aria-label="Desde quando" placeholder="desde (opcional)" />
        <button>Relacionar</button>
      </form>
    </details>
  );
}
