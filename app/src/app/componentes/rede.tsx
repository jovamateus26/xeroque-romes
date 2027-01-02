'use client';
/** Mural de investigação: post-its, polaroides e fios. Arraste um ponto até outro para ligar. */
import { useEffect, useRef, useState } from 'react';
import { api, fazer } from './base';
import { CartaoPonto, montarPontos, nomeDe, type Ponto } from './pontos';
import { frase, quebrar, tipoDePapel } from '../../lib/mural';
import { siteDe } from '../../lib/linhas';
import { CartaoPessoa, urlFoto, type Pessoa } from './pessoa';
import { aparece, escolherCentro, ramoDe } from '../../lib/pessoas';
import { A_CLASSIFICAR, usados } from '../../lib/linhas';
import { confirmado } from '../../lib/checagem';
import { TIPOS } from '../../lib/tempo';
import { RELACOES, VINCULOS } from '../../lib/relacoes';
import fibra from '../texturas/papel.webp';

type XY = { x: number; y: number };
/** O centro do quadro: a pessoa ou organização principal, ou o tema. */
const CENTRO = 0;

const COLUNA = 340, PRIMEIRA = 380;
const CORES = ['#a3202a', '#27507a', '#2f6b47', '#a8690f', '#5a3f7d', '#1d6468'];

/** Tamanho e conteúdo do papel de um ponto. */
function papel(p: Ponto) {
  const tipo = tipoDePapel(p);
  const w = p.tipo === 'deducao' || p.tipo === 'linha' ? 250 : 220;
  const partes = quebrar(nomeDe(p), tipo === 'recorte' ? 21 : 23, 3);
  // Só o post-it leva o resumo; recorte e pasta mostram a manchete.
  const corpo = tipo === 'postit' && p.texto ? quebrar(frase(p.texto), 29, 4) : [];
  const fonte = p.apoios[0];
  const topo = tipo === 'recorte' ? [siteDe(fonte.url), String(fonte.publicado_em ?? '').match(/^\d{4}-\d{2}-\d{2}/)?.[0]].filter(Boolean).join(' · ').slice(0, 30)
    : tipo === 'pasta' ? 'DOCUMENTO' : '';
  return { w, h: 40 + (topo ? 22 : 0) + partes.length * 22 + (corpo.length ? 8 + corpo.length * 19 : 0), tipo, partes, corpo, topo };
}
const giro = (id: number) => ((id * 47) % 7) - 3;
/** Onde o alfinete fica: é dele que os fios saem. */
const pino = (c: XY, h: number): XY => ({ x: c.x, y: c.y - h / 2 + 10 });

/** Contorno do recorte: borda de baixo rasgada. */
const rasgado = (w: number, h: number) => `M${-w / 2} ${-h / 2} H${w / 2} V${h / 2 - 4}`
  + Array.from({ length: 12 }, (_, i) => ` L${w / 2 - ((i + 1) * w) / 12} ${h / 2 - (i % 2 ? 6 : 0)}`).join('') + ' Z';

type Gente = { id: number; tipo: string; w: number; h: number; pos: XY | null; em: number };
/** Quem fica preso a `em`, em fileiras debaixo dele: o lugar é contado do meio da borda de baixo. */
function fileiras(gente: Gente[], em: number) {
  const cabe = em === CENTRO ? 300 : 420, lugares = new Map<number, XY>();
  let h = 0;
  for (const tipo of ['pessoa', 'organizacao']) {
    const l = gente.filter((x) => x.em === em && !x.pos && x.tipo === tipo);
    const n = Math.floor((cabe + 14) / ((l[0]?.w ?? cabe) + 14));
    for (let i = 0; i < l.length; i += n) {
      const f = l.slice(i, i + n);
      let x = -f.reduce((s, g) => s + g.w + 14, -14) / 2;
      for (const g of f) { lugares.set(g.id, { x: x + g.w / 2, y: h + 16 + g.h / 2 }); x += g.w + 14; }
      h += Math.max(...f.map((g) => g.h)) + 16;
    }
  }
  return { lugares, h };
}

/** O principal no meio, os assuntos dos dois lados e os ramos abrindo para fora; deduções embaixo. O que você arrastou fica onde deixou. */
function desenhar(pontos: Ponto[], gente: Gente[], alturaCentro: number) {
  const pos = new Map<number, XY>([[CENTRO, { x: 0, y: 0 }]]);
  const porId = new Map(pontos.map((p) => [p.id, p]));
  const arvore = pontos.filter((p) => p.tipo !== 'deducao');
  const filhos = (id: number) => arvore.filter((p) => p.sob === id);
  const raizes = arvore.filter((p) => p.sob === null || !porId.has(p.sob))
    .sort((a, b) => Number(a.titulo === A_CLASSIFICAR) - Number(b.titulo === A_CLASSIFICAR) || a.id - b.id);
  const proprio = (p: Ponto) => papel(p).h + fileiras(gente, p.id).h + 28;
  const abaixo = (p: Ponto): number => filhos(p.id).reduce((s, f) => s + alto(f), 0);
  const alto = (p: Ponto): number => Math.max(proprio(p), abaixo(p)) + (p.tipo === 'linha' ? 26 : 0);
  const por = (p: Ponto, x: number, topo: number) => {
    const h = alto(p);
    pos.set(p.id, { x, y: topo + (h - proprio(p) + papel(p).h) / 2 });
    let y = topo + (h - abaixo(p)) / 2;
    for (const f of filhos(p.id)) { por(f, x + Math.sign(x) * COLUNA, y); y += alto(f); }
  };
  let fundo = alturaCentro / 2 + fileiras(gente, CENTRO).h;
  // Alterna os lados pela ordem, e não pela altura: abrir um ramo não troca ninguém de lado.
  for (const lado of [0, 1]) {
    const meus = raizes.filter((_, i) => i % 2 === lado), total = meus.reduce((s, r) => s + alto(r), 0);
    let y = -total / 2;
    for (const r of meus) { por(r, lado ? PRIMEIRA : -PRIMEIRA, y); y += alto(r); }
    fundo = Math.max(fundo, total / 2);
  }
  for (const p of arvore) if (p.pos) pos.set(p.id, p.pos);

  const deds = pontos.filter((p) => p.tipo === 'deducao');
  const fundura = (p: Ponto, vistos = 0): number => (vistos > 8 ? 1 : 1 + Math.max(0, ...p.bases.map((b) => porId.get(b)).filter((b) => b?.tipo === 'deducao').map((b) => fundura(b!, vistos + 1))));
  const alvo = deds.map((d) => ({ d, n: fundura(d) })).sort((a, b) => a.n - b.n || a.d.id - b.d.id);
  for (const { d, n } of alvo) {
    if (d.pos) { pos.set(d.id, d.pos); continue; }
    const xs = d.bases.map((b) => pos.get(b)?.x).filter((v) => v !== undefined) as number[];
    const meio = xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0, y = fundo + 150 + (n - 1) * 240;
    let livre = meio; // vai para os lados até não encostar
    for (let i = 0; i < 40 && [...pos.values()].some((o) => Math.abs(o.y - y) < 200 && Math.abs(o.x - livre) < 270); i++) livre = meio + (i % 2 ? -1 : 1) * Math.ceil((i + 1) / 2) * 90;
    pos.set(d.id, { x: livre, y });
  }
  return pos;
}

/** Fio de alfinete a alfinete, com uma leve barriga. */
const fio = (a: XY, b: XY) => `M${a.x} ${a.y} Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 + Math.min(26, Math.hypot(b.x - a.x, b.y - a.y) / 14)} ${b.x} ${b.y}`;

export function Rede({ id, dados, recarregar, sel, setSel, verDesc, verPessoas, verOrgs }: {
  id: string; dados: any; recarregar: () => void; sel: number | null; setSel: (n: number | null) => void; verDesc: boolean; verPessoas: boolean; verOrgs: boolean;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const [vista, setVista] = useState<{ x: number; y: number; z: number } | null>(null);
  const [movidos, setMovidos] = useState<Record<number, XY>>({});
  const [arrasto, setArrasto] = useState<{ id: number; de: XY; para: XY; alvo: number | null } | null>(null);
  const [elo, setElo] = useState<{ de: number; para: number; x: number; y: number } | null>(null);
  const gesto = useRef<{ tipo: 'no' | 'fundo' | 'pessoa'; id: number; x: number; y: number; andou: boolean } | null>(null);
  const [pessoaSel, setPessoaSel] = useState<number | null>(null);
  useEffect(() => { if (sel) setPessoaSel(null); }, [sel]); // um cartão aberto por vez

  const todos = montarPontos(dados);
  const pontos = todos.filter((p) => (verDesc ? !p.oculto || p.repete : !p.oculto && p.estado !== 'descartado')).map((p) => (movidos[p.id] ? { ...p, pos: movidos[p.id] } : p));
  const porId = new Map(pontos.map((p) => [p.id, p]));
  const porIdTodos = new Map(todos.map((p) => [p.id, p]));
  const noCaso = (dados.pessoas as Pessoa[]).filter((x) => !x.oculta).map((x) => {
    const dela = todos.filter((p) => p.tipo !== 'deducao' && p.estado !== 'descartado' && aparece(x.apelidos, p));
    return { ...x, dela, n: dela.length };
  });
  const entendido = dados.caso.entendimento;
  const centro = escolherCentro(noCaso, entendido, dados.caso.principal);
  const gente = noCaso.filter((x) => x.id === centro?.id || (x.n && (x.tipo === 'organizacao' ? verOrgs : verPessoas))).map((x) => {
    // Ponto escondido acende pelo ancestral visível mais próximo.
    const visiveis = new Set<number>(), vezes = new Map<number, number>();
    for (const p of x.dela) {
      let a: Ponto | undefined = p;
      for (let i = 0; a && !porId.has(a.id) && i < 20; i++) a = a.sob === null ? undefined : porIdTodos.get(a.sob);
      if (a && porId.has(a.id)) visiveis.add(a.id);
      if (p.linhaDe !== null && porId.has(p.linhaDe)) vezes.set(p.linhaDe, (vezes.get(p.linhaDe) ?? 0) + 1);
    }
    // Um fio só: para o assunto em que mais aparece.
    const em = [...vezes].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? CENTRO;
    const org = x.tipo === 'organizacao', principal = x.id === centro?.id, w = principal ? (org ? 240 : 200) : org ? 200 : 130;
    const linhasNome = quebrar(x.nome, org ? 17 : Math.floor(w / 8), org ? 3 : 2);
    return { ...x, em, principal, pos: principal ? null : x.pos, visiveis: [...visiveis], w, linhasNome, h: org ? 48 + linhasNome.length * 20 : w + 14 + linhasNome.length * 18 };
  });
  const principal = gente.find((x) => x.principal);
  const tema = quebrar(entendido?.elementos?.[0]?.nome || dados.caso.titulo, 20, 3);
  const caixaCentro = principal ?? { w: 260, h: 76 + tema.length * 26 };
  const penduradas = gente.filter((x) => !x.principal);
  const pos = desenhar(pontos, penduradas, caixaCentro.h);
  if (arrasto && arrasto.id > 0) pos.set(arrasto.id, arrasto.para);
  const medida = (i: number) => (i === CENTRO ? caixaCentro : papel(porId.get(i)!));
  const lugar = new Map<number, XY>();
  for (const em of new Set(penduradas.map((x) => x.em))) {
    const c = pos.get(em)!, y = c.y + medida(em).h / 2;
    for (const [i, d] of fileiras(penduradas, em).lugares) lugar.set(i, { x: c.x + d.x, y: y + d.y });
  }
  for (const x of penduradas) if (x.pos) lugar.set(x.id, x.pos);
  if (principal) lugar.set(principal.id, pos.get(CENTRO)!);
  if (arrasto && arrasto.id < 0) lugar.set(-arrasto.id, arrasto.para);
  const conta = new Set(usados(todos).map((p) => p.id));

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

  // Enquadra o desenho inteiro, contando o espaço do título e dos atalhos.
  const enquadrar = () => {
    const caixaDe = (c: XY, w: number, h: number) => ({ x0: c.x - w / 2 - 16, x1: c.x + w / 2 + 16, y0: c.y - h / 2 - 16, y1: c.y + h / 2 + 16 });
    const l = [...pos].map(([i, p]) => { const t = medida(i); return caixaDe(p, t.w, t.h); })
      .concat(gente.map((x) => caixaDe(lugar.get(x.id)!, x.w, x.h)));
    const x0 = Math.min(...l.map((c) => c.x0)), x1 = Math.max(...l.map((c) => c.x1)), y0 = Math.min(...l.map((c) => c.y0)), y1 = Math.max(...l.map((c) => c.y1));
    const topo = 76, pe_ = 30, z = Math.min(1.15, (tam.w - 70) / (x1 - x0), (tam.h - topo - pe_) / (y1 - y0));
    setVista({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 - (topo - pe_) / 2 / z, z });
  };
  // Refaz o enquadramento ao abrir ou fechar um ramo e quando a janela muda.
  const desenho = `${tam.w}x${tam.h}:${pontos.map((p) => p.id).join(',')}:${gente.map((x) => x.id).join(',')}:${principal?.id}`;
  useEffect(() => { if (tam.w && pontos.length) enquadrar(); }, [desenho]);

  const v = vista ?? { x: -60, y: 0, z: 0.8 };
  const ladrilho = Math.round(900 * v.z);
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
    if (g.tipo === 'fundo' || (g.tipo === 'pessoa' && g.id === principal?.id)) { // o centro não sai do lugar
      g.x = e.clientX; g.y = e.clientY;
      setVista({ ...v, x: v.x - dx / v.z, y: v.y - dy / v.z });
      return;
    }
    const m = mundo(e);
    if (g.tipo === 'pessoa') return setArrasto((a) => ({ id: -g.id, de: a?.de ?? lugar.get(g.id)!, para: m, alvo: null }));
    const perto = pontos.find((p) => p.id !== g.id && Math.abs(pos.get(p.id)!.x - m.x) < papel(p).w / 2 && Math.abs(pos.get(p.id)!.y - m.y) < papel(p).h / 2);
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

  const acesa = gente.find((x) => x.id === pessoaSel), acesos = new Set(acesa?.visiveis);
  const escolhido = sel ? porId.get(sel) : undefined;
  const lugarCartao = (p: XY, r: number) => {
    const alto = Math.min(520, tam.h * 0.62) + 70; // o máximo da folha, no globals.css
    const t = tela(p), larg = Math.min(360, tam.w - 24), esq = t.x + r * v.z + 24 + larg > tam.w;
    return { left: Math.max(12, Math.min(tam.w - larg - 12, esq ? t.x - r * v.z - 24 - larg : t.x + r * v.z + 24)), top: Math.max(70, Math.min(tam.h - alto, t.y - 90)), width: larg };
  };
  const linhas: { de: number; para: number; tipo: string; acesa: boolean }[] = [
    ...dados.elos.filter((e: any) => porId.has(e.de) && porId.has(e.para)).map((e: any) => ({ de: e.de, para: e.para, tipo: porId.get(e.para)!.estado === 'confirmado' ? 'elo' : 'elo sugerida', acesa: conta.has(e.de) && conta.has(e.para) })),
    // Ao centro ligam só os assuntos. Esse fio organiza o caso, não afirma ligação: cor neutra e sem rótulo.
    ...pontos.filter((p) => p.tipo !== 'deducao' && (p.sob === null || !porId.has(p.sob))).map((p) => ({ de: p.id, para: CENTRO, tipo: 'topo', acesa: conta.has(p.id) })),
    // Cada linha ou informação tem um fio só: o do pai.
    ...pontos.filter((p) => p.tipo !== 'deducao' && p.sob !== null && porId.has(p.sob)).map((p) => ({ de: p.id, para: p.sob!, tipo: 'dentro', acesa: conta.has(p.id) })),
  ];

  const raizes = todos.filter((p) => p.tipo !== 'deducao' && p.sob === null).map((p) => p.id).sort((a, b) => a - b);
  const cor = (i: number) => {
    let a = porIdTodos.get(i);
    for (let n = 0; a && a.sob !== null && n < 20; n++) a = porIdTodos.get(a.sob);
    const k = a ? raizes.indexOf(a.id) : -1;
    return k < 0 ? '#f3efe2' : CORES[k % CORES.length];
  };
  // O fio do centro sai de trás do retrato.
  const alfinete = (i: number) => (i === CENTRO ? pos.get(CENTRO)! : pino(pos.get(i)!, papel(porId.get(i)!).h));
  const alfinetePessoa = (x: (typeof gente)[number]) => {
    const c = lugar.get(x.id)!;
    return x.tipo === 'organizacao' ? { x: c.x + x.w / 2 - 14, y: c.y - x.h / 2 + 8 } : pino(c, x.h); // no canto, para não cobrir a faixa
  };
  const desenharFio = (l: (typeof linhas)[number]) => {
    const d = fio(alfinete(l.de), alfinete(l.para));
    return (
      <g key={`${l.de}-${l.para}`} className={`linha-fio ${l.tipo}${l.acesa ? '' : ' apagada'}${confirmado(l.de, todos, conta) ? '' : ' nao-confirmada'}`}>
        <path d={d} className="sombra" />
        <path d={d} className="corpo" stroke={l.tipo === 'topo' ? '#efe6d2' : l.tipo.includes('sugerida') ? '#8e5fd0' : cor(l.de)} />
        <path d={d} className="trama" />
        {l.tipo.startsWith('elo') && <path d={d} className="pega" onPointerDown={(e) => { e.stopPropagation(); const r = caixa.current!.getBoundingClientRect(); setElo({ de: l.de, para: l.para, x: e.clientX - r.left, y: e.clientY - r.top }); }} />}
      </g>
    );
  };

  return (
    <div ref={caixa} className="tabuleiro"
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('.flutua')) apertar(e, 'fundo'); }} onPointerMove={mover} onPointerUp={soltar}>
      {/* Camada própria: ao arrastar o fundo ela só desliza, sem redesenhar a cortiça. */}
      <div className="cortica" style={{ inset: -ladrilho, backgroundSize: ladrilho, transform: `translate(${(tam.w / 2 - v.x * v.z) % ladrilho}px,${(tam.h / 2 - v.y * v.z) % ladrilho}px)` }} />
      <svg width={tam.w} height={tam.h} viewBox={`${v.x - tam.w / 2 / v.z} ${v.y - tam.h / 2 / v.z} ${(tam.w || 1) / v.z} ${(tam.h || 1) / v.z}`}>
        <defs>
          <pattern id="fibra" width={512} height={512} patternUnits="userSpaceOnUse"><image href={fibra.src} width={512} height={512} /></pattern>
          <linearGradient id="luz" x2="0.25" y2="1"><stop stopOpacity={0.13} /><stop offset="0.16" stopOpacity={0.02} /><stop offset="0.6" stopColor="#fff" stopOpacity={0.16} /><stop offset="1" stopOpacity={0.12} /></linearGradient>
          <linearGradient id="vidro" x2="1" y2="1"><stop stopColor="#fff" stopOpacity={0.34} /><stop offset="0.42" stopColor="#fff" stopOpacity={0.05} /><stop offset="0.43" stopColor="#fff" stopOpacity={0} /><stop offset="1" stopOpacity={0.18} /></linearGradient>
          <radialGradient id="brilho" cx="0.34" cy="0.3" r="0.75"><stop stopColor="#fff" stopOpacity={0.95} /><stop offset="0.22" stopColor="#fff" stopOpacity={0.3} /><stop offset="0.5" stopOpacity={0} /><stop offset="1" stopOpacity={0.6} /></radialGradient>
        </defs>
        {/* Atrás dos papéis, para não riscar o texto. */}
        {linhas.map(desenharFio)}
        {penduradas.filter((x) => x.em !== CENTRO || pontos.length).map((x) => <path key={`f${x.id}`} d={fio(alfinetePessoa(x), alfinete(x.em))} className={`fio-pessoa${x.tipo === 'organizacao' ? ' org' : ''}`} />)}
        {pontos.map((p) => {
          const a = pos.get(p.id)!, { w, h, partes, corpo, topo, tipo: forma } = papel(p), ded = p.tipo === 'deducao';
          const tipo = forma !== 'postit' ? forma : ded ? (p.estado !== 'confirmado' ? 'lilas' : 'ficha') : p.e_linha ? 'assunto' : 'nota';
          const y0 = -h / 2, yTitulo = y0 + (topo ? 54 : 34), yCorpo = yTitulo + partes.length * 22 + 6;
          const contorno = forma === 'recorte' ? rasgado(w, h)
            : forma === 'pasta' ? `M${-w / 2} ${y0 + 6} v-14 h74 l12 14 H${w / 2} V${h / 2} H${-w / 2} Z`
            : `M${-w / 2} ${y0} H${w / 2} L${w / 2 - 2} ${h / 2 - 5} Q${w / 6} ${h / 2 + 3} ${-w / 2} ${h / 2} Z`; // post-it com a ponta levantada
          const duas = (p.leituras?.length ?? 0) > 1;
          const vale = conta.has(p.id);
          const escondidos = ded ? 0 : p.guardados;
          return (
            <g key={p.id} transform={`translate(${a.x} ${a.y})`} onPointerDown={(e) => apertar(e, 'no', p.id)}
              className={`no ${tipo} ${p.estado}${vale ? '' : ' desligado'}${sel === p.id || acesos.has(p.id) ? ' aceso' : ''}${acesos.has(p.id) ? ' citado' : ''}${arrasto?.alvo === p.id ? ' alvo' : ''}${ded && !p.texto ? ' pensando' : ''}`}>
              <g className="corpo-no">
                <g transform={`rotate(${giro(p.id)} 0 ${10 - h / 2})`}>
                  <path d={contorno} className="folha" />
                  <path d={contorno} fill="url(#fibra)" /><path d={contorno} fill="url(#luz)" />
                  {duas && <rect x={p.leitura ? -w / 2 : 0} y={y0} width={w / 2} height={h} className="meia" />}
                  {topo && <><text y={y0 + 32} textAnchor="middle" className="topo">{topo}</text>
                    <path d={`M${12 - w / 2} ${y0 + 39} H${w / 2 - 12}`} className="regua" /></>}
                  {TIPOS[p.categoria ?? ''] && <text x={14 - w / 2} y={y0 + 16} fontSize="15" className="tipo">{TIPOS[p.categoria!][0]}<title>{TIPOS[p.categoria!][1]}</title></text>}
                  <text y={yTitulo} textAnchor="middle" className="manchete">{partes.map((t, i) => <tspan key={i} x={0} dy={i ? 22 : 0}>{t}</tspan>)}</text>
                  {corpo.length > 0 && <text y={yCorpo + 8} textAnchor="middle" className="resumo">{corpo.map((t, i) => <tspan key={i} x={0} dy={i ? 19 : 0}>{t}</tspan>)}</text>}
                </g>
              </g>
              {!ded && (escondidos > 0 || (p.aberto && p.abriveis > 0)) && (
                <g className="selo" transform={`translate(${w / 2 - 6} ${h / 2 - 2})`} onPointerDown={(e) => { e.stopPropagation(); fazer(() => api(`pontos/${p.id}`, 'PATCH', { aberto: !p.aberto }), recarregar); }}>
                  <title>{p.aberto ? 'Fechar o ramo' : `${escondidos} escondido(s): abrir`}</title>
                  <rect x={-22} y={-13} width={44} height={26} rx={13} />
                  <text y={6} textAnchor="middle">{p.aberto ? '−' : `+${escondidos}`}</text>
                </g>)}
            </g>
          );
        })}
        {gente.map((x) => {
          const a = lugar.get(x.id)!, foto = x.w - 16;
          if (x.tipo === 'organizacao') {
            const ramo = ramoDe(x.nome), x0 = -x.w / 2, y0 = -x.h / 2;
            return (
              <g key={`p${x.id}`} transform={`translate(${a.x} ${a.y})`} className={`pessoa org ${ramo.classe}${pessoaSel === x.id ? ' aceso' : ''}`} onPointerDown={(e) => apertar(e, 'pessoa', x.id)}>
                <title>{x.nome}</title>
                <rect x={x0} y={y0} width={x.w} height={x.h} rx={5} className="folha" />
                <rect x={x0} y={y0} width={x.w} height={x.h} rx={5} fill="url(#fibra)" />
                <path d={`M${x0} ${y0 + 5} q0 -5 5 -5 H${x.w / 2 - 5} q5 0 5 5 V${y0 + 26} H${x0} Z`} className="faixa" />
                <text x={x0 + 10} y={y0 + 19} className="ramo">{ramo.icone}</text>
                <text x={x0 + 32} y={y0 + 18} className="ramo">{ramo.rotulo}</text>
                <text y={y0 + 50} textAnchor="middle" className="razao">{x.linhasNome.map((n, i) => <tspan key={i} x={0} dy={i ? 20 : 0}>{n}</tspan>)}</text>
              </g>
            );
          }
          return (
            <g key={`p${x.id}`} transform={`translate(${a.x} ${a.y})`} className={`pessoa${pessoaSel === x.id ? ' aceso' : ''}`} onPointerDown={(e) => apertar(e, 'pessoa', x.id)}>
              <g transform={`rotate(${giro(x.id + 3)} 0 ${10 - x.h / 2})`}>
                <rect x={-x.w / 2} y={-x.h / 2} width={x.w} height={x.h} className="folha" />
                <rect x={-x.w / 2} y={-x.h / 2} width={x.w} height={x.h} fill="url(#fibra)" />
                <svg x={-foto / 2} y={8 - x.h / 2} width={foto} height={foto} viewBox="0 0 100 100">
                  <rect width={100} height={100} className="sem-foto" />
                  {!x.foto && <path d="M50 20a17 19 0 0 1 9 35v6c16 4 27 10 29 39H12c2-29 13-35 29-39v-6a17 19 0 0 1 9-35z" className="vulto" />}
                </svg>
                {x.foto && <image href={urlFoto(x)} x={-foto / 2} y={8 - x.h / 2} width={foto} height={foto} preserveAspectRatio="xMidYMin slice" />}
                <rect x={-foto / 2} y={8 - x.h / 2} width={foto} height={foto} fill="url(#vidro)" />
                {(x.sugestao || x.auto || (x.candidata_info && !x.foto)) && <text x={x.w / 2 - 14} y={24 - x.h / 2} textAnchor="middle" className="duvida">?<title>{x.sugestao ? 'Já existe no banco: abra para vincular' : x.auto ? 'Preenchido automaticamente: confira' : 'Há uma foto de notícia para você confirmar'}</title></text>}
                <text y={foto + 26 - x.h / 2} textAnchor="middle" className="nome">{x.linhasNome.map((n, i) => <tspan key={i} x={0} dy={i ? 18 : 0}>{n}</tspan>)}</text>
              </g>
            </g>
          );
        })}
        {pontos.length > 0 && !principal && (
          <g className="no tema">
            <g className="corpo-no">
              {['folha', 'fibra', 'luz'].map((c) => <rect key={c} x={-caixaCentro.w / 2} y={-caixaCentro.h / 2} width={caixaCentro.w} height={caixaCentro.h} className={c} fill={`url(#${c})`} />)}
              <text y={38 - caixaCentro.h / 2} textAnchor="middle" className="carimbo">TEMA</text>
              <text y={70 - caixaCentro.h / 2} textAnchor="middle" className="manchete">{tema.map((l, i) => <tspan key={i} x={0} dy={i ? 26 : 0}>{l}</tspan>)}</text>
            </g>
          </g>
        )}
        {acesa && acesa.visiveis.map((i) => <path key={`a${i}`} d={fio(alfinetePessoa(acesa), alfinete(i))} className="fio-pessoa aceso" />)}
        {(dados.relacoes ?? []).filter((r: any) => porId.has(r.de) && porId.has(r.para)).map((r: any) => {
          const a = alfinete(r.de), c = alfinete(r.para);
          // Arco para fora do centro, maior quanto mais longe: relações na mesma coluna não se cobrem.
          const mx = (a.x + c.x) / 2 + (a.x + c.x < 0 ? -1 : 1) * (30 + Math.hypot(c.x - a.x, c.y - a.y) / 3), my = (a.y + c.y) / 2;
          return <g key={`r${r.id}`} className={`relacao${r.confirmada ? '' : ' nao-confirmada'}`}>
            <path d={`M${a.x} ${a.y} Q${mx} ${my} ${c.x} ${c.y}`} />
            <text x={(a.x + 2 * mx + c.x) / 4} y={my} textAnchor="middle">{RELACOES[r.tipo] ?? r.tipo}</text>
          </g>;
        })}
        {(dados.vinculos ?? []).map((v: any) => {
          const de = gente.find((g) => g.id === v.de), para = gente.find((g) => g.id === v.para);
          if (!de || !para || todos.find((x) => x.id === v.ponto_id)?.estado === 'descartado') return null;
          const a = alfinetePessoa(de), c = alfinetePessoa(para);
          // Arco para baixo, longe dos rostos. Contínuo só se o ponto da fonte está confirmado.
          const mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2 + 60 + Math.abs(c.x - a.x) / 6;
          return <g key={`v${v.id}`} className={`relacao${confirmado(v.ponto_id, todos, conta) ? '' : ' nao-confirmada'}`}>
            <path d={`M${a.x} ${a.y} Q${mx} ${my} ${c.x} ${c.y}`} />
            <text x={mx} y={(a.y + 2 * my + c.y) / 4} textAnchor="middle">{VINCULOS[v.tipo] ?? v.tipo}</text>
          </g>;
        })}
        {arrasto && arrasto.id > 0 && <path d={fio(arrasto.de, arrasto.para)} className="fantasma" />}
        {[...pontos.map((p) => ({ k: `${p.id}`, c: alfinete(p.id), cor: cor(p.id) })), ...gente.map((x) => ({ k: `p${x.id}`, c: alfinetePessoa(x), cor: CORES[x.tipo === 'organizacao' ? 1 : 0] })),
          ...(pontos.length && !principal ? [{ k: 'c', c: pino(pos.get(CENTRO)!, caixaCentro.h), cor: CORES[3] }] : [])].map((x) => (
          <g key={x.k} className="alfinete" transform={`translate(${x.c.x} ${x.c.y})`}><ellipse cx={6} cy={9} rx={9} ry={6} className="sombra" /><circle r={9} fill={x.cor} /><circle r={9} fill="url(#brilho)" /></g>))}
      </svg>
      {escolhido && !arrasto && <div className="flutua" style={lugarCartao(pos.get(escolhido.id)!, papel(escolhido).w / 2)}>
        <CartaoPonto key={escolhido.id} p={escolhido} todos={todos} busca={dados.ramos.filter((r: any) => r.ponto_id === escolhido.id).at(-1)} recarregar={recarregar} escolher={setSel} fechar={() => setSel(null)} />
      </div>}
      {(() => {
        const x = acesa;
        return x && !arrasto && <div className="flutua" style={lugarCartao(lugar.get(x.id)!, x.w / 2)}>
          <CartaoPessoa key={x.id} p={x} outras={(dados.pessoas as Pessoa[]).filter((o) => o.id !== x.id)} pontos={x.dela} vinculos={dados.vinculos ?? []} todos={todos} recarregar={recarregar}
            noCentro={x.principal} fixado={dados.caso.principal === x.id} centralizar={(pessoa) => fazer(() => api(`casos/${id}/centro`, 'PUT', { pessoa }), recarregar)}
            escolher={(i) => { setPessoaSel(null); setSel(i); }} fechar={() => setPessoaSel(null)} />
        </div>;
      })()}
      {elo && <div className="flutua desfazer" style={{ left: elo.x + 8, top: elo.y + 8 }}>
        <button onClick={() => { fazer(() => api(`casos/${id}/soltar`, 'POST', { de: elo.de, para: elo.para }), recarregar); setElo(null); }}>Desfazer ligação</button>
        <button onClick={() => setElo(null)}>✕</button>
      </div>}
      {pontos.length > 1 && <button className="flutua enquadrar" onClick={enquadrar} title="Ver o quadro inteiro" aria-label="Ver o quadro inteiro">⛶</button>}
    </div>
  );
}
