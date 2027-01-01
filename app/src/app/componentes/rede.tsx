'use client';
/** Quadro de deduções: pistas, nós de dedução e a esfera da conclusão. Arraste um ponto até outro para ligar. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, fazer } from './base';
import { CartaoPonto, montarPontos, nomeDe, type Ponto } from './pontos';
import { Conclusao, estadoConclusao } from './conclusao';
import { arte } from './arte';
import { CartaoPessoa, urlFoto, type Pessoa } from './pessoa';
import { aparece, chaveNome } from '../../lib/pessoas';
import { A_CLASSIFICAR, usados } from '../../lib/linhas';

type XY = { x: number; y: number };
const CONCLUSAO = 0;

const COLUNA = 440;

/** Quebra o nome em até três linhas curtas, para o rótulo caber embaixo do nó. */
function quebrar(s: string) {
  const l: string[] = [];
  for (const w of s.split(/\s+/)) {
    if (l.length && (l[l.length - 1] + ' ' + w).length <= 20) l[l.length - 1] += ' ' + w;
    else l.push(w);
  }
  if (l.length > 3) { l.length = 3; l[2] += '…'; }
  return l;
}

const raio = (p?: Ponto) => (!p ? 96 : p.tipo === 'deducao' || p.e_linha ? 46 : 21);
/** Quanto o ponto ocupa abaixo do centro, com o rótulo. */
const pe = (p?: Ponto) => raio(p) + 22 + quebrar(p ? nomeDe(p) : 'Conclusão').length * 30;

/** Níveis em colunas, da conclusão (direita) para a esquerda. O que você arrastou fica onde deixou. */
function desenhar(pontos: Ponto[]) {
  const pos = new Map<number, XY>();
  const porId = new Map(pontos.map((p) => [p.id, p]));
  const arvore = pontos.filter((p) => p.tipo !== 'deducao');
  const filhos = (id: number) => arvore.filter((p) => p.sob === id);
  const raizes = arvore.filter((p) => p.sob === null || !porId.has(p.sob))
    .sort((a, b) => Number(a.titulo === A_CLASSIFICAR) - Number(b.titulo === A_CLASSIFICAR) || a.id - b.id);
  let y = 0;
  const por = (p: Ponto, nivel: number): number => {
    if (pos.has(p.id)) return pos.get(p.id)!.y;
    const meus = filhos(p.id), inicio = y;
    const alto = !meus.length && !p.e_linha ? Math.max(58, quebrar(nomeDe(p)).length * 30 + 14) : raio(p) + pe(p) + 26;
    let meio: number;
    if (!meus.length) { meio = y + (p.e_linha ? raio(p) + 13 : alto / 2); y += alto; }
    else {
      const ys = meus.map((f) => por(f, nivel + 1));
      meio = (ys[0] + ys[ys.length - 1]) / 2;
      y = Math.max(y, meio + pe(p) + 26, inicio + alto);
    }
    pos.set(p.id, { x: -nivel * COLUNA, y: meio });
    return meio;
  };
  for (const r of raizes) { por(r, 0); y += 30; }
  const metade = y / 2;
  for (const [id, p] of pos) pos.set(id, { x: p.x, y: p.y - metade });
  for (const p of arvore) if (p.pos) pos.set(p.id, p.pos);

  const deds = pontos.filter((p) => p.tipo === 'deducao');
  const fundura = (p: Ponto, vistos = 0): number => (vistos > 8 ? 1 : 1 + Math.max(0, ...p.bases.map((b) => porId.get(b)).filter((b) => b?.tipo === 'deducao').map((b) => fundura(b!, vistos + 1))));
  const alvo = deds.map((d) => ({ d, n: fundura(d) })).sort((a, b) => a.n - b.n || a.d.id - b.d.id);
  for (const { d, n } of alvo) {
    if (d.pos) { pos.set(d.id, d.pos); continue; }
    const ys = d.bases.map((b) => pos.get(b)?.y).filter((v) => v !== undefined) as number[];
    const centro = ys.length ? ys.reduce((s, v) => s + v, 0) / ys.length : 0, x = n * COLUNA;
    let livre = centro; // desce ou sobe até não encostar
    for (let i = 0; i < 40 && [...pos.values()].some((o) => Math.abs(o.x - x) < 300 && Math.abs(o.y - livre) < 210); i++) livre = centro + (i % 2 ? -1 : 1) * Math.ceil((i + 1) / 2) * 110;
    pos.set(d.id, { x, y: livre });
  }
  const xs = deds.map((d) => pos.get(d.id)!.x);
  pos.set(CONCLUSAO, { x: (xs.length ? Math.max(...xs) : 0) + COLUNA + 60, y: 0 });
  return pos;
}

/** O fio sai do nó, anda reto até passar o rótulo e só faz a curva no vão entre as colunas. */
const fio = (a: XY, b: XY) => {
  const s = b.x >= a.x ? 1 : -1, folga = Math.min(150, Math.abs(b.x - a.x) / 2.6);
  const x0 = a.x + s * folga, x1 = b.x - s * folga, m = (x0 + x1) / 2;
  return `M${a.x} ${a.y} L${x0} ${a.y} C${m} ${a.y} ${m} ${b.y} ${x1} ${b.y} L${b.x} ${b.y}`;
};

export function Rede({ id, dados, recarregar, sel, setSel, verDesc }: {
  id: string; dados: any; recarregar: () => void; sel: number | null; setSel: (n: number | null) => void; verDesc: boolean;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const [vista, setVista] = useState<{ x: number; y: number; z: number } | null>(null);
  const [movidos, setMovidos] = useState<Record<number, XY>>({});
  const [arrasto, setArrasto] = useState<{ id: number; de: XY; para: XY; alvo: number | null } | null>(null);
  const [elo, setElo] = useState<{ de: number; para: number; x: number; y: number } | null>(null);
  const gesto = useRef<{ tipo: 'no' | 'fundo' | 'pessoa'; id: number; x: number; y: number; andou: boolean } | null>(null);
  const imagens = useMemo(arte, []);
  const [verPessoas, setVerPessoas] = useState(true);
  const [pessoaSel, setPessoaSel] = useState<number | null>(null);

  const todos = montarPontos(dados);
  const pontos = todos.filter((p) => (verDesc ? !p.oculto || p.repete : !p.oculto && p.estado !== 'descartado')).map((p) => (movidos[p.id] ? { ...p, pos: movidos[p.id] } : p));
  const porId = new Map(pontos.map((p) => [p.id, p]));
  const pos = desenhar(pontos);
  if (arrasto && arrasto.id > 0) pos.set(arrasto.id, arrasto.para);

  // Pessoas ficam numa coluna à esquerda, na altura dos pontos em que aparecem. Fios só delas.
  const principal = chaveNome(dados.caso.entendimento?.quem?.[0] ?? '');
  const porIdTodos = new Map(todos.map((p) => [p.id, p]));
  const gente = (verPessoas ? (dados.pessoas as Pessoa[]).filter((x) => !x.oculta) : []).map((x) => {
    const dela = todos.filter((p) => p.tipo !== 'deducao' && p.estado !== 'descartado' && aparece(x.apelidos, p));
    // Ponto escondido liga pelo ancestral visível mais próximo.
    const visiveis = new Set<number>();
    for (const p of dela) {
      let a: Ponto | undefined = p;
      for (let i = 0; a && !porId.has(a.id) && i < 20; i++) a = a.sob === null ? undefined : porIdTodos.get(a.sob);
      if (a && porId.has(a.id)) visiveis.add(a.id);
    }
    return { ...x, dela, visiveis: [...visiveis], principal: x.apelidos.includes(principal), r: x.apelidos.includes(principal) ? 84 : 52 };
  }).filter((x) => x.principal || x.dela.length);
  const esquerda = Math.min(0, ...[...pos.values()].map((p) => p.x)) - COLUNA;
  const altura = (x: (typeof gente)[number]) => (x.visiveis.length ? x.visiveis.reduce((s, i) => s + pos.get(i)!.y, 0) / x.visiveis.length : 0);
  const lugar = new Map<number, XY>();
  let chao = -Infinity;
  for (const x of [...gente].sort((a, b) => altura(a) - altura(b))) {
    const y = Math.max(altura(x), chao + x.r);
    lugar.set(x.id, x.pos ?? { x: esquerda, y });
    chao = y + x.r + 70;
  }
  if (arrasto && arrasto.id < 0) lugar.set(-arrasto.id, arrasto.para);
  const { b, titulo, texto } = estadoConclusao(dados);
  const conta = new Set(usados(todos).map((p) => p.id));
  const baseDeOutra = new Set(dados.elos.map((e: any) => e.de));

  useEffect(() => {
    const el = caixa.current!;
    const medir = () => setTam({ w: el.clientWidth, h: el.clientHeight });
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    const roda = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.flutua')) return;
      e.preventDefault();
      const r = el.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
      setVista((v) => {
        if (!v) return v;
        const z = Math.min(2.6, Math.max(0.2, v.z * (e.deltaY < 0 ? 1.12 : 0.89)));
        return { z, x: v.x + dx / v.z - dx / z, y: v.y + dy / v.z - dy / z }; // aproxima no ponteiro
      });
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => { o.disconnect(); el.removeEventListener('wheel', roda); };
  }, []);

  // Enquadra o desenho inteiro, contando os rótulos e o espaço do título e dos atalhos.
  const comFilho = new Set(pontos.filter((p) => p.tipo !== 'deducao' && p.sob !== null).map((p) => p.sob));
  /** Folha pequena leva o nome ao lado (nenhum fio chega nela pela esquerda); o resto, embaixo. */
  const aoLado = (p: Ponto) => p.tipo !== 'deducao' && !p.e_linha && !comFilho.has(p.id);
  const enquadrar = () => {
    const l = [...pos].map(([i, p]) => { const q = porId.get(i); const lado = q && aoLado(q);
      return { x0: p.x - (lado ? 320 : Math.max(140, raio(q))), x1: p.x + Math.max(lado ? 30 : 140, raio(q)), y0: p.y - raio(q) - 20, y1: p.y + (lado ? 40 : pe(q)) }; })
      .concat(gente.map((x) => { const p = lugar.get(x.id)!; return { x0: p.x - 160, x1: p.x + 160, y0: p.y - x.r - 20, y1: p.y + x.r + 60 }; }));
    const x0 = Math.min(...l.map((c) => c.x0)), x1 = Math.max(...l.map((c) => c.x1)), y0 = Math.min(...l.map((c) => c.y0)), y1 = Math.max(...l.map((c) => c.y1));
    const topo = 112, pe_ = 34, z = Math.min(1.15, (tam.w - 40) / (x1 - x0), (tam.h - topo - pe_) / (y1 - y0));
    setVista({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 - (topo - pe_) / 2 / z, z });
  };
  // Refaz o enquadramento ao abrir ou fechar um ramo e quando a janela muda.
  const desenho = `${tam.w}x${tam.h}:${pontos.map((p) => p.id).join(',')}:${gente.map((x) => x.id).join(',')}`;
  useEffect(() => { if (tam.w && pontos.length) enquadrar(); }, [desenho]);

  const v = vista ?? { x: -60, y: 0, z: 0.8 };
  const mundo = (e: React.PointerEvent): XY => {
    const r = caixa.current!.getBoundingClientRect();
    return { x: v.x + (e.clientX - r.left - r.width / 2) / v.z, y: v.y + (e.clientY - r.top - r.height / 2) / v.z };
  };
  const tela = (p: XY) => ({ x: (p.x - v.x) * v.z + tam.w / 2, y: (p.y - v.y) * v.z + tam.h / 2 });

  const apertar = (e: React.PointerEvent, tipo: 'no' | 'fundo' | 'pessoa', alvo = -1) => {
    e.stopPropagation();
    caixa.current!.setPointerCapture(e.pointerId);
    gesto.current = { tipo, id: alvo, x: e.clientX, y: e.clientY, andou: false };
    setElo(null);
  };
  const mover = (e: React.PointerEvent) => {
    const g = gesto.current;
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.andou && Math.hypot(dx, dy) < 6) return;
    g.andou = true;
    if (g.tipo === 'fundo' || g.id === CONCLUSAO) {
      g.x = e.clientX; g.y = e.clientY;
      setVista({ ...v, x: v.x - dx / v.z, y: v.y - dy / v.z });
      return;
    }
    const m = mundo(e);
    if (g.tipo === 'pessoa') return setArrasto((a) => ({ id: -g.id, de: a?.de ?? lugar.get(g.id)!, para: m, alvo: null }));
    const perto = pontos.find((p) => p.id !== g.id && Math.hypot(pos.get(p.id)!.x - m.x, pos.get(p.id)!.y - m.y) < raio(p) + 22);
    setArrasto((a) => ({ id: g.id, de: a?.de ?? pos.get(g.id)!, para: m, alvo: perto?.id ?? null }));
  };
  const soltar = () => {
    const g = gesto.current, a = arrasto;
    gesto.current = null; setArrasto(null);
    if (!g) return;
    if (!g.andou) {
      if (g.tipo === 'fundo') { setPessoaSel(null); return setSel(null); }
      if (g.tipo === 'pessoa') { setSel(null); return setPessoaSel(g.id); }
      setPessoaSel(null);
      const p = porId.get(g.id);
      // Clicar de novo numa dedução de duas leituras alterna entre elas.
      if (sel === g.id && p && (p.leituras?.length ?? 0) > 1) return void fazer(() => api(`pontos/${p.id}`, 'PATCH', { leitura: p.leitura ? 0 : 1 }), recarregar);
      return setSel(g.id);
    }
    if (g.tipo === 'pessoa' && a) return void fazer(() => api(`pessoas/${g.id}`, 'PATCH', { pos: a.para }), recarregar);
    if (g.tipo !== 'no' || !a) return;
    if (a.alvo !== null) {
      setMovidos((m) => { const n = { ...m }; delete n[a.id]; return n; });
      fazer(() => api(`casos/${id}/ligar`, 'POST', { de: a.id, para: a.alvo }), recarregar); setSel(null);
    }
    else {
      setMovidos((m) => ({ ...m, [a.id]: a.para }));
      fazer(() => api(`pontos/${a.id}`, 'PATCH', { pos: a.para }), recarregar);
    }
  };

  const escolhido = sel ? porId.get(sel) : undefined;
  const lugarCartao = (p: XY, r: number, alto = 440) => {
    const t = tela(p), larg = Math.min(360, tam.w - 24), esq = t.x + r * v.z + 24 + larg > tam.w;
    return { left: Math.max(12, Math.min(tam.w - larg - 12, esq ? t.x - r * v.z - 24 - larg : t.x + r * v.z + 24)), top: Math.max(70, Math.min(tam.h - alto, t.y - 90)), width: larg };
  };
  const linhas: { de: number; para: number; tipo: string; acesa: boolean }[] = [
    ...dados.elos.filter((e: any) => porId.has(e.de) && porId.has(e.para)).map((e: any) => ({ de: e.de, para: e.para, tipo: porId.get(e.para)!.estado === 'confirmado' ? 'elo' : 'elo sugerida', acesa: conta.has(e.de) && conta.has(e.para) })),
    // Ao caso ligam só os assuntos e as deduções que não alimentam outra.
    ...pontos.filter((p) => (p.tipo === 'linha' || p.tipo === 'deducao') && !baseDeOutra.has(p.id)).map((p) => ({ de: p.id, para: CONCLUSAO, tipo: p.tipo === 'deducao' && p.estado !== 'confirmado' ? 'topo sugerida' : 'topo', acesa: conta.has(p.id) })),
    // Cada linha ou informação tem um fio só: o do pai.
    ...pontos.filter((p) => p.tipo !== 'deducao' && p.sob !== null && porId.has(p.sob)).map((p) => ({ de: p.id, para: p.sob!, tipo: 'dentro', acesa: conta.has(p.id) })),
  ];

  return (
    <div ref={caixa} className="tabuleiro" style={imagens ? { backgroundImage: `url(${imagens.fundo})` } : undefined}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('.flutua')) apertar(e, 'fundo'); }} onPointerMove={mover} onPointerUp={soltar}>
      <svg width={tam.w} height={tam.h} viewBox={`${v.x - tam.w / 2 / v.z} ${v.y - tam.h / 2 / v.z} ${(tam.w || 1) / v.z} ${(tam.h || 1) / v.z}`}>
        <defs>
          <clipPath id="meiaE" clipPathUnits="objectBoundingBox"><path d="M0 0 H.57 L.43 1 H0 Z" /></clipPath>
          <clipPath id="redondo" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5" /></clipPath>
          <clipPath id="meiaD" clipPathUnits="objectBoundingBox"><path d="M.57 0 H1 V1 H.43 Z" /></clipPath>
        </defs>
        {linhas.map((l, i) => {
          const d = fio(pos.get(l.de)!, pos.get(l.para)!);
          return (
            <g key={`${l.de}-${l.para}`} className={`linha-fio ${l.tipo}${l.acesa ? '' : ' apagada'}`}>
              <path d={d} className="corpo" />
              {l.acesa && <path d={d} className="pulso" pathLength={100} style={{ animationDelay: `-${(i * 0.7) % 5}s` }} />}
              {l.tipo.startsWith('elo') && <path d={d} className="pega" onPointerDown={(e) => { e.stopPropagation(); const r = caixa.current!.getBoundingClientRect(); setElo({ de: l.de, para: l.para, x: e.clientX - r.left, y: e.clientY - r.top }); }} />}
            </g>
          );
        })}
        {gente.flatMap((x) => x.visiveis.map((i) => <path key={`p${x.id}-${i}`} d={fio(lugar.get(x.id)!, pos.get(i)!)} className={`fio-pessoa${pessoaSel === x.id ? ' aceso' : ''}`} />))}
        {arrasto && arrasto.id > 0 && <path d={fio(arrasto.de, arrasto.para)} className="fantasma" />}
        {imagens && pontos.map((p) => {
          const a = pos.get(p.id)!, r = raio(p), ded = p.tipo === 'deducao', grande = ded || p.e_linha, lado = (r * 200) / 60;
          const duas = (p.leituras?.length ?? 0) > 1;
          const cor = ded ? (p.estado !== 'confirmado' ? 'lilas' : 'branco') : 'azul';
          const banco = grande ? imagens.no : imagens.pista;
          const img = (c: 'azul' | 'branco' | 'lilas', corte?: string) => <image href={banco[c]} x={-lado / 2} y={-lado / 2} width={lado} height={lado} clipPath={corte} />;
          const vale = conta.has(p.id);
          const partes = quebrar(nomeDe(p)), lados = aoLado(p);
          const escondidos = ded ? 0 : p.guardados;
          const rotulo = <text x={lados ? -r - 10 : 0} y={lados ? 8 - (partes.length - 1) * 14 : r + 30} textAnchor={lados ? 'end' : 'middle'}>
            {partes.map((t, i) => <tspan key={i} x={lados ? -r - 10 : 0} dy={i ? 28 : 0}>{t}</tspan>)}</text>;
          return (
            <g key={p.id} transform={`translate(${a.x} ${a.y})`} onPointerDown={(e) => apertar(e, 'no', p.id)}
              className={`no ${p.estado}${vale ? '' : ' desligado'}${sel === p.id ? ' aceso' : ''}${arrasto?.alvo === p.id ? ' alvo' : ''}${ded && !p.texto ? ' pensando' : ''}`}>
              <circle r={r + 14} className="alcance" />
              <g className="corpo-no">
                {duas ? <>{img(p.leitura ? 'lilas' : cor, 'url(#meiaE)')}{img(p.leitura ? cor : 'lilas', 'url(#meiaD)')}</> : img(cor)}
                {!grande && p.estado === 'confirmado' && <circle r={5} className="nucleo" />}
              </g>
              {rotulo}
              {!ded && (escondidos > 0 || (p.aberto && p.abriveis > 0)) && (
                <g className="selo" transform={`translate(${r + 4} ${-r - 2})`} onPointerDown={(e) => { e.stopPropagation(); fazer(() => api(`pontos/${p.id}`, 'PATCH', { aberto: !p.aberto }), recarregar); }}>
                  <title>{p.aberto ? 'Fechar o ramo' : `${escondidos} escondido(s): abrir`}</title>
                  <rect x={-20} y={-13} width={40} height={26} rx={13} />
                  <text y={6} textAnchor="middle">{p.aberto ? '−' : `+${escondidos}`}</text>
                </g>)}
            </g>
          );
        })}
        {gente.map((x) => {
          const a = lugar.get(x.id)!;
          return (
            <g key={`p${x.id}`} transform={`translate(${a.x} ${a.y})`} className={`pessoa${pessoaSel === x.id ? ' aceso' : ''}`} onPointerDown={(e) => apertar(e, 'pessoa', x.id)}>
              <circle r={x.r} className="moldura" />
              {x.foto ? <image href={urlFoto(x)} x={5 - x.r} y={5 - x.r} width={2 * x.r - 10} height={2 * x.r - 10} preserveAspectRatio="xMidYMid slice" clipPath="url(#redondo)" />
                : <text y={11} textAnchor="middle" className="grande">{x.nome.split(/\s+/).slice(0, 2).map((s) => s[0]).join('').toUpperCase()}</text>}
              <text y={x.r + 30} textAnchor="middle">{quebrar(x.nome)[0]}</text>
            </g>
          );
        })}
        {imagens && pontos.length > 0 && (() => {
          const a = pos.get(CONCLUSAO)!, lado = (raio() * 200) / 60;
          return (
            <g transform={`translate(${a.x} ${a.y})`} className={`no conclusao${b.ativos.length ? '' : ' desligado'}${texto ? '' : ' antiga'}${sel === CONCLUSAO ? ' aceso' : ''}`}
              onPointerDown={(e) => apertar(e, 'no', CONCLUSAO)}>
              <circle r={raio()} className="alcance" />
              <g className="corpo-no"><image href={imagens.no.ouro} x={-lado / 2} y={-lado / 2} width={lado} height={lado} /></g>
              <text y={raio() + 40} textAnchor="middle" className="grande">{titulo}</text>
            </g>
          );
        })()}
      </svg>
      {escolhido && !arrasto && <div className="flutua" style={lugarCartao(pos.get(escolhido.id)!, raio(escolhido))}>
        <CartaoPonto key={escolhido.id} p={escolhido} todos={todos} busca={dados.ramos.filter((r: any) => r.ponto_id === escolhido.id).at(-1)} recarregar={recarregar} escolher={setSel} fechar={() => setSel(null)} />
      </div>}
      {sel === CONCLUSAO && <div className="flutua" style={lugarCartao(pos.get(CONCLUSAO)!, raio(), 600)}>
        <Conclusao id={id} dados={dados} recarregar={recarregar} escolher={setSel} fechar={() => setSel(null)} />
      </div>}
      {(() => {
        const x = gente.find((g) => g.id === pessoaSel);
        return x && !arrasto && <div className="flutua" style={lugarCartao(lugar.get(x.id)!, x.r, 520)}>
          <CartaoPessoa key={x.id} p={x} outras={(dados.pessoas as Pessoa[]).filter((o) => o.id !== x.id)} pontos={x.dela} recarregar={recarregar}
            escolher={(i) => { setPessoaSel(null); setSel(i); }} fechar={() => setPessoaSel(null)} />
        </div>;
      })()}
      {dados.pessoas.length > 0 && <div className="flutua pessoas-barra">
        <button onClick={() => setVerPessoas(!verPessoas)}>👤 {verPessoas ? 'esconder' : 'mostrar'} pessoas</button>
        {(dados.pessoas as Pessoa[]).some((p) => p.oculta) && <button onClick={() => fazer(() => Promise.all((dados.pessoas as Pessoa[]).filter((p) => p.oculta).map((p) => api(`pessoas/${p.id}`, 'PATCH', { oculta: false }))), recarregar)}>restaurar ocultas</button>}
      </div>}
      {elo && <div className="flutua desfazer" style={{ left: elo.x + 8, top: elo.y + 8 }}>
        <button onClick={() => { fazer(() => api(`casos/${id}/soltar`, 'POST', { de: elo.de, para: elo.para }), recarregar); setElo(null); }}>✂ Desfazer ligação</button>
        <button onClick={() => setElo(null)}>✕</button>
      </div>}
      {pontos.length > 1 && <button className="flutua centralizar" onClick={enquadrar}>⌖ enquadrar</button>}
    </div>
  );
}
