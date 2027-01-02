'use client';
/** Mural de investigação: post-its, polaroides e fios. Arraste um ponto até outro para ligar. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, fazer } from './base';
import { CartaoPonto, montarPontos, nomeDe, type Ponto } from './pontos';
import { frase, quebrar, tipoDePapel } from '../../lib/mural';
import { siteDe } from '../../lib/linhas';
import { CartaoPessoa, urlFoto, type Pessoa } from './pessoa';
import { aparece, escolherCentro, ramoDe } from '../../lib/pessoas';
import { usados } from '../../lib/linhas';
import { caminho, CENTRO, encaixar, escalaDe, etiqueta, pesoDe, posicionar, rota, rotaPremissa, rotaPreso, saidas, solto, type Caixa, type XY } from '../../lib/quadro';
import { confirmado } from '../../lib/checagem';
import { TIPOS } from '../../lib/tempo';
import { RELACOES, VINCULOS } from '../../lib/relacoes';
import fibra from '../texturas/papel.webp';

const CORES = ['#e0404b', '#3f8fe0', '#45b06c', '#f4c430', '#a274e6', '#27b3bb'];
const NEUTRO = '#f1e7d0', SUGERIDA = '#c9a6ff';

/** Tamanho e conteúdo do papel de um ponto. */
function papel(p: Ponto, e: number) {
  const tipo = tipoDePapel(p);
  const w = p.tipo === 'deducao' || p.tipo === 'linha' ? 250 : 220;
  const partes = quebrar(nomeDe(p), tipo === 'recorte' ? 21 : 23, 3);
  // Só o post-it leva o resumo; recorte e pasta mostram a manchete.
  const corpo = tipo === 'postit' && p.texto ? quebrar(frase(p.texto), 29, 4) : [];
  const fonte = p.apoios[0];
  const topo = tipo === 'recorte' ? [siteDe(fonte.url), String(fonte.publicado_em ?? '').match(/^\d{4}-\d{2}-\d{2}/)?.[0]].filter(Boolean).join(' · ').slice(0, 30)
    : tipo === 'pasta' ? 'DOCUMENTO' : '';
  const h = 40 + (topo ? 22 : 0) + partes.length * 22 + (corpo.length ? 8 + corpo.length * 19 : 0);
  // w e h já na escala do quadro; lw e lh, antes dela.
  return { w: w * e, h: h * e, lw: w, lh: h, e, tipo, partes, corpo, topo };
}
const giro = (id: number) => ((id * 47) % 7) - 3;
/** Contorno do recorte: borda de baixo rasgada. */
const rasgado = (w: number, h: number) => `M${-w / 2} ${-h / 2} H${w / 2} V${h / 2 - 4}`
  + Array.from({ length: 12 }, (_, i) => ` L${w / 2 - ((i + 1) * w) / 12} ${h / 2 - (i % 2 ? 6 : 0)}`).join('') + ' Z';

type Fio = { k: string; de: number; para: number; pts: XY[]; cor: string; classe: string; elo?: boolean; certo?: boolean };

export function Rede({ id, dados, recarregar, sel, setSel, verDesc, verPessoas, verOrgs, organizar, aoMexer }: {
  id: string; dados: any; recarregar: () => void; sel: number | null; setSel: (n: number | null) => void; verDesc: boolean; verPessoas: boolean; verOrgs: boolean; organizar: () => void; aoMexer: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });
  const [vista, setVista] = useState<{ x: number; y: number; z: number } | null>(null);
  /** Lugares recém-guardados, até o servidor responder. Chaves do quadro: pessoa é -id. */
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
    const e = principal ? 1.2 : 0.88, h = org ? 48 + linhasNome.length * 20 : w + 14 + linhasNome.length * 18;
    return { ...x, em, principal, pos: principal ? null : movidos[-x.id] ?? x.pos, visiveis: [...visiveis], linhasNome, e, lw: w, lh: h, w: w * e, h: h * e };
  });
  const principal = gente.find((x) => x.principal);
  const tema = quebrar(entendido?.elementos?.[0]?.nome || dados.caso.titulo, 20, 3);
  const caixaCentro = principal ?? { w: 260, h: 76 + tema.length * 26 };
  const penduradas = gente.filter((x) => !x.principal);
  // O peso conta tudo o que há no ramo, aberto ou fechado: abrir não muda tamanho nem lugar na fila.
  const pesos = new Map(todos.map((p) => [p.id, pesoDe(p, porIdTodos)]));
  const maior = Math.max(...todos.filter((p) => p.tipo === 'linha').map((p) => pesos.get(p.id)!));
  const papeis = new Map(pontos.map((p) => [p.id, papel(p, escalaDe(p, pesos.get(p.id)!, maior))]));
  const entrada = [pontos.map((p) => ({ id: p.id, sob: p.sob, deducao: p.tipo === 'deducao', bases: p.bases, pos: p.pos, peso: pesos.get(p.id)!, w: papeis.get(p.id)!.w, h: papeis.get(p.id)!.h })),
    penduradas.map((x) => ({ id: x.id, org: x.tipo === 'organizacao', w: x.w, h: x.h, pos: x.pos, em: x.em })), { w: caixaCentro.w, h: caixaCentro.h }] as const;
  const lugares = useMemo(() => posicionar(...entrada), [JSON.stringify(entrada)]); // andar pelo quadro não refaz a conta
  const pos = new Map(lugares);
  // Sem nada guardado, o quadro se organiza sozinho. Depois que você mexe, tudo fica guardado e só o botão reorganiza.
  const mexido = pontos.some((p) => p.pos) || penduradas.some((x) => x.pos);
  /** O papel leva o ramo e quem está preso nele. */
  const juntoDe = (id: number) => {
    const ramo = new Set([id, ...(porId.get(id)?.membros ?? [])]);
    return [...ramo, ...penduradas.filter((x) => ramo.has(x.em)).map((x) => -x.id)];
  };
  const chave = (x: { id: number; principal: boolean }) => (x.principal ? CENTRO : -x.id);
  if (arrasto && pos.has(arrasto.id)) {
    const c = pos.get(arrasto.id)!, dx = arrasto.para.x - c.x, dy = arrasto.para.y - c.y;
    for (const i of juntoDe(arrasto.id)) { const o = pos.get(i); if (o) pos.set(i, { ...o, x: o.x + dx, y: o.y + dy }); }
  }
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
    const l = [...pos.values()].map((c) => ({ x0: c.x - c.w / 2 - 20, x1: c.x + c.w / 2 + 20, y0: c.y - c.h / 2 - 20, y1: c.y + c.h / 2 + 20 }));
    const x0 = Math.min(...l.map((c) => c.x0)), x1 = Math.max(...l.map((c) => c.x1)), y0 = Math.min(...l.map((c) => c.y0)), y1 = Math.max(...l.map((c) => c.y1));
    const topo = 76, pe_ = 30, z = Math.min(1.15, (tam.w - 70) / (x1 - x0), (tam.h - topo - pe_) / (y1 - y0));
    setVista({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 - (topo - pe_) / 2 / z, z });
  };
  // Refaz o enquadramento ao abrir ou fechar um ramo, quando o peso muda tamanhos e lugares e quando a janela muda.
  const desenho = `${tam.w}x${tam.h}:${pontos.map((p) => `${p.id}=${pesos.get(p.id)}`).join(',')}:${gente.map((x) => x.id).join(',')}:${principal?.id}`;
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
    if (g.tipo === 'pessoa') return setArrasto((a) => ({ id: -g.id, de: a?.de ?? pos.get(-g.id)!, para: m, alvo: null }));
    const perto = pontos.find((p) => p.id !== g.id && Math.abs(pos.get(p.id)!.x - m.x) < pos.get(p.id)!.w / 2 && Math.abs(pos.get(p.id)!.y - m.y) < pos.get(p.id)!.h / 2);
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
    if (!a) return;
    aoMexer();
    if (a.alvo !== null) {
      fazer(() => api(`casos/${id}/ligar`, 'POST', { de: a.id, para: a.alvo }), recarregar); setSel(null);
    }
    else {
      const agora: Record<number, XY> = {}, junto = new Set(juntoDe(a.id)), todas = [...pos];
      const d = encaixar(todas.filter(([i]) => junto.has(i)).map(([, p]) => p), todas.filter(([i]) => !junto.has(i)).map(([, p]) => p));
      for (const [i, p] of todas) if (i !== CENTRO) agora[i] = { x: Math.round(p.x + (junto.has(i) ? d.x : 0)), y: Math.round(p.y + (junto.has(i) ? d.y : 0)) };
      // O que está escondido no ramo e já tinha lugar vai junto.
      const de = lugares.get(a.id)!;
      for (const i of junto) { const p = porIdTodos.get(i)?.pos; if (p && !pos.has(i)) agora[i] = { x: p.x + a.para.x + d.x - de.x, y: p.y + a.para.y + d.y - de.y }; }
      setMovidos(agora);
      const lista = Object.entries(agora).map(([i, p]) => ({ id: Number(i), ...p }));
      fazer(() => api(`casos/${id}/posicoes`, 'POST', { pontos: lista.filter((p) => p.id > 0), pessoas: lista.filter((p) => p.id < 0).map((p) => ({ ...p, id: -p.id })) }),
        async () => { await recarregar(); setMovidos((m) => (m === agora ? {} : m)); });
    }
  };

  const acesa = gente.find((x) => x.id === pessoaSel), acesos = new Set(acesa?.visiveis);
  const escolhido = sel ? porId.get(sel) : undefined;
  const lugarCartao = (p: XY, r: number) => {
    const alto = Math.min(520, tam.h * 0.62) + 70; // o máximo da folha, no globals.css
    const t = tela(p), larg = Math.min(360, tam.w - 24), esq = t.x + r * v.z + 24 + larg > tam.w;
    return { left: Math.max(12, Math.min(tam.w - larg - 12, esq ? t.x - r * v.z - 24 - larg : t.x + r * v.z + 24)), top: Math.max(70, Math.min(tam.h - alto, t.y - 90)), width: larg };
  };
  const raizes = todos.filter((p) => p.tipo !== 'deducao' && p.sob === null).map((p) => p.id).sort((a, b) => a - b);
  const cor = (i: number) => {
    let a = porIdTodos.get(i);
    for (let n = 0; a && a.sob !== null && n < 20; n++) a = porIdTodos.get(a.sob);
    const k = a ? raizes.indexOf(a.id) : -1;
    return k < 0 ? '#f3efe2' : CORES[k % CORES.length];
  };

  const obst: Caixa[] = [...pos.values()];
  const c = (i: number) => pos.get(i)!;
  const estilo = (p: number) => (conta.has(p) ? '' : ' apagada');
  const nivel = (p: Ponto) => { let n = 0; for (let a: Ponto | undefined = p; a && a.sob !== null && porId.has(a.sob) && n < 20; a = porId.get(a.sob)) n++; return n; };
  const elos = (dados.elos as { de: number; para: number }[]).filter((e) => porId.has(e.de) && porId.has(e.para));
  const saida = saidas(pontos.map((p) => ({ id: p.id, sob: p.sob, deducao: p.tipo === 'deducao' })), pos);
  const fios: Fio[] = [
    ...penduradas.filter((x) => x.em !== CENTRO || pontos.length).map((x) => ({ k: `f${x.id}`, de: -x.id, para: x.em, pts: rotaPreso(c(x.em), c(-x.id), obst), cor: x.em === CENTRO ? NEUTRO : cor(x.em), classe: 'preso' })),
    // Cada assunto ou informação tem um fio só: o do pai. O do centro organiza o caso, não afirma ligação.
    ...pontos.filter((p) => p.tipo !== 'deducao').map((p) => {
      const para = p.sob !== null && porId.has(p.sob) ? p.sob : CENTRO;
      return { k: `${p.id}-${para}`, de: p.id, para, certo: confirmado(p.id, todos, conta), pts: rota(c(para), c(p.id), obst, 0, saida.get(p.id)), cor: cor(p.id), classe: `n${Math.min(2, nivel(p))}${estilo(p.id)}` };
    }),
    ...elos.map((e) => {
      const bases = elos.filter((o) => o.para === e.para).sort((a, b) => c(a.de).x - c(b.de).x), sugerida = porId.get(e.para)!.estado !== 'confirmado';
      return { k: `${e.de}-${e.para}`, de: e.de, para: e.para, elo: true, certo: !sugerida && confirmado(e.de, todos, conta), cor: sugerida ? SUGERIDA : cor(e.de), pts: rotaPremissa(c(e.de), c(e.para), bases.indexOf(e), bases.length, obst),
        classe: `n1${estilo(e.de)}${conta.has(e.para) ? '' : ' apagada'}` };
    }),
  ];
  const relacoes: (Fio & { nome: string; placa: Caixa })[] = [];
  const relacionar = (k: string, de: number, para: number, nome: string, certa: boolean) => {
    const i = relacoes.length, dy = -0.12 - (i % 4) * 0.09, pts = rota(c(de), c(para), obst, dy, dy, (i % 4) * 18);
    relacoes.push({ k, de, para, pts, nome, cor: NEUTRO, classe: 'relacao', certo: certa, placa: etiqueta(pts, nome.length * 8 + (certa ? 36 : 18), 24, [...obst, ...relacoes.map((r) => r.placa)]) });
  };
  for (const r of dados.relacoes ?? []) if (porId.has(r.de) && porId.has(r.para)) relacionar(`r${r.id}`, r.de, r.para, RELACOES[r.tipo] ?? r.tipo, r.confirmada);
  for (const r of dados.vinculos ?? []) {
    const de = gente.find((g) => g.id === r.de), para = gente.find((g) => g.id === r.para);
    if (de && para && todos.find((x) => x.id === r.ponto_id)?.estado !== 'descartado') relacionar(`v${r.id}`, chave(de), chave(para), VINCULOS[r.tipo] ?? r.tipo, confirmado(r.ponto_id, todos, conta));
  }

  // Foco: o que foi clicado, o caminho até o centro e o que se liga a ele. O resto escurece.
  const foco = new Set<number>();
  const subir = (i: number) => { for (let a = porId.get(i), n = 0; a && n < 20; n++) { foco.add(a.id); a = a.sob === null ? undefined : porId.get(a.sob); } if (porId.get(i)?.tipo !== 'deducao') foco.add(CENTRO); };
  const alvoFoco = escolhido ? escolhido.id : acesa ? chave(acesa) : null;
  if (alvoFoco !== null && !arrasto) {
    foco.add(alvoFoco);
    (acesa ? acesa.visiveis : [alvoFoco, ...(escolhido?.bases ?? [])]).forEach(subir);
    for (const f of [...fios, ...relacoes]) if (!acesa || f.classe.startsWith('relacao')) { if (f.de === alvoFoco) foco.add(f.para); if (f.para === alvoFoco) foco.add(f.de); }
    if (escolhido) for (const x of gente) if (x.visiveis.includes(escolhido.id)) foco.add(chave(x));
  }
  const fora = (...ids: number[]) => (foco.size && !ids.every((i) => foco.has(i)) ? ' fora' : '');
  const acesosFios: Fio[] = acesa ? acesa.visiveis.map((i) => ({ k: `a${i}`, de: chave(acesa), para: i, pts: rota(c(chave(acesa)), c(i), obst), cor: '#ff4d4d', classe: 'preso' })) : [];
  const corda = (f: Fio) => {
    const d = caminho(f.pts);
    return (
      <g key={f.k} className={`corda ${f.classe}${fora(f.de, f.para)}`}>
        {['sombra', 'contorno', 'corpo', 'trama', 'trama clara'].map((n) => <path key={n} d={d} className={n} stroke={n === 'corpo' ? f.cor : undefined} />)}
        {f.elo && <path d={d} className="pega" onPointerDown={(e) => { e.stopPropagation(); const r = caixa.current!.getBoundingClientRect(); setElo({ de: f.de, para: f.para, x: e.clientX - r.left, y: e.clientY - r.top }); }} />}
      </g>
    );
  };
  /** As pontas amarradas, por cima dos papéis. */
  const nosDo = (f: Fio) => <g key={`n${f.k}`} className={`laco ${f.classe}${fora(f.de, f.para)}`}>{[f.pts[0], f.pts.at(-1)!].map((p, i) => <circle key={i} cx={p.x} cy={p.y} fill={f.cor} />)}</g>;

  return (
    <div ref={caixa} className="tabuleiro"
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('.flutua')) apertar(e, 'fundo'); }} onPointerMove={mover} onPointerUp={soltar}>
      {/* Camada própria: ao arrastar o fundo ela só desliza, sem redesenhar a cortiça. */}
      <div className="cortica" style={{ inset: -ladrilho, backgroundSize: ladrilho, transform: `translate(${(tam.w / 2 - v.x * v.z) % ladrilho}px,${(tam.h / 2 - v.y * v.z) % ladrilho}px)` }} />
      <svg style={{ '--tela': `${1 / v.z}px` } as React.CSSProperties} width={tam.w} height={tam.h} viewBox={`${v.x - tam.w / 2 / v.z} ${v.y - tam.h / 2 / v.z} ${(tam.w || 1) / v.z} ${(tam.h || 1) / v.z}`}>
        <defs>
          <pattern id="fibra" width={512} height={512} patternUnits="userSpaceOnUse"><image href={fibra.src} width={512} height={512} /></pattern>
          <linearGradient id="luz" x2="0.25" y2="1"><stop stopOpacity={0.13} /><stop offset="0.16" stopOpacity={0.02} /><stop offset="0.6" stopColor="#fff" stopOpacity={0.16} /><stop offset="1" stopOpacity={0.12} /></linearGradient>
          <linearGradient id="vidro" x2="1" y2="1"><stop stopColor="#fff" stopOpacity={0.34} /><stop offset="0.42" stopColor="#fff" stopOpacity={0.05} /><stop offset="0.43" stopColor="#fff" stopOpacity={0} /><stop offset="1" stopOpacity={0.18} /></linearGradient>
          <radialGradient id="brilho" cx="0.34" cy="0.3" r="0.75"><stop stopColor="#fff" stopOpacity={0.95} /><stop offset="0.22" stopColor="#fff" stopOpacity={0.3} /><stop offset="0.5" stopOpacity={0} /><stop offset="1" stopOpacity={0.6} /></radialGradient>
        </defs>
        {/* Atrás dos papéis, para não riscar o texto. */}
        {fios.map(corda)}
        {relacoes.map(corda)}
        {pontos.map((p) => {
          const a = pos.get(p.id)!, { lw: w, lh: h, e: escala, partes, corpo, topo, tipo: forma } = papeis.get(p.id)!, ded = p.tipo === 'deducao';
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
              className={`no ${tipo} ${p.estado}${vale ? '' : ' desligado'}${sel === p.id || acesos.has(p.id) ? ' aceso' : ''}${acesos.has(p.id) ? ' citado' : ''}${arrasto?.alvo === p.id ? ' alvo' : ''}${ded && !p.texto ? ' pensando' : ''}${fora(p.id)}`}>
              <g className="corpo-no">
                <g transform={`scale(${escala}) rotate(${giro(p.id)} 0 ${10 - h / 2})`}>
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
                <g className="selo" transform={`translate(${a.w / 2 - 6} ${a.h / 2 - 2})`} onPointerDown={(e) => { e.stopPropagation(); fazer(() => api(`pontos/${p.id}`, 'PATCH', { aberto: !p.aberto }), recarregar); }}>
                  <title>{p.aberto ? 'Fechar o ramo' : `${escondidos} escondido(s): abrir`}</title>
                  <rect x={-22} y={-13} width={44} height={26} rx={13} />
                  <text y={6} textAnchor="middle">{p.aberto ? '−' : `+${escondidos}`}</text>
                </g>)}
            </g>
          );
        })}
        {gente.map((x) => {
          const a = pos.get(chave(x))!, w = x.lw, h = x.lh, foto = w - 16;
          if (x.tipo === 'organizacao') {
            const ramo = ramoDe(x.nome), x0 = -w / 2, y0 = -h / 2;
            return (
              <g key={`p${x.id}`} transform={`translate(${a.x} ${a.y}) scale(${x.e})`} className={`pessoa org ${ramo.classe}${pessoaSel === x.id ? ' aceso' : ''}${fora(chave(x))}`} onPointerDown={(e) => apertar(e, 'pessoa', x.id)}>
                <title>{x.nome}</title>
                <rect x={x0} y={y0} width={w} height={h} rx={5} className="folha" />
                <rect x={x0} y={y0} width={w} height={h} rx={5} fill="url(#fibra)" />
                <path d={`M${x0} ${y0 + 5} q0 -5 5 -5 H${w / 2 - 5} q5 0 5 5 V${y0 + 26} H${x0} Z`} className="faixa" />
                <text x={x0 + 10} y={y0 + 19} className="ramo">{ramo.icone}</text>
                <text x={x0 + 32} y={y0 + 18} className="ramo">{ramo.rotulo}</text>
                <text y={y0 + 50} textAnchor="middle" className="razao">{x.linhasNome.map((n, i) => <tspan key={i} x={0} dy={i ? 20 : 0}>{n}</tspan>)}</text>
              </g>
            );
          }
          return (
            <g key={`p${x.id}`} transform={`translate(${a.x} ${a.y}) scale(${x.e})`} className={`pessoa${pessoaSel === x.id ? ' aceso' : ''}${fora(chave(x))}`} onPointerDown={(e) => apertar(e, 'pessoa', x.id)}>
              <g transform={`rotate(${giro(x.id + 3)} 0 ${10 - h / 2})`}>
                <rect x={-w / 2} y={-h / 2} width={w} height={h} className="folha" />
                <rect x={-w / 2} y={-h / 2} width={w} height={h} fill="url(#fibra)" />
                <svg x={-foto / 2} y={8 - h / 2} width={foto} height={foto} viewBox="0 0 100 100">
                  <rect width={100} height={100} className="sem-foto" />
                  {!x.foto && <path d="M50 20a17 19 0 0 1 9 35v6c16 4 27 10 29 39H12c2-29 13-35 29-39v-6a17 19 0 0 1 9-35z" className="vulto" />}
                </svg>
                {x.foto && <image href={urlFoto(x)} x={-foto / 2} y={8 - h / 2} width={foto} height={foto} preserveAspectRatio="xMidYMin slice" />}
                <rect x={-foto / 2} y={8 - h / 2} width={foto} height={foto} fill="url(#vidro)" />
                {(x.sugestao || x.auto || (x.candidata_info && !x.foto)) && <text x={w / 2 - 14} y={24 - h / 2} textAnchor="middle" className="duvida">?<title>{x.sugestao ? 'Já existe no banco: abra para vincular' : x.auto ? 'Preenchido automaticamente: confira' : 'Há uma foto de notícia para você confirmar'}</title></text>}
                <text y={foto + 26 - h / 2} textAnchor="middle" className="nome">{x.linhasNome.map((n, i) => <tspan key={i} x={0} dy={i ? 18 : 0}>{n}</tspan>)}</text>
              </g>
            </g>
          );
        })}
        {pontos.length > 0 && !principal && (
          <g className={`no tema${fora(CENTRO)}`}>
            <g className="corpo-no">
              {['folha', 'fibra', 'luz'].map((c) => <rect key={c} x={-caixaCentro.w / 2} y={-caixaCentro.h / 2} width={caixaCentro.w} height={caixaCentro.h} className={c} fill={`url(#${c})`} />)}
              <text y={38 - caixaCentro.h / 2} textAnchor="middle" className="carimbo">TEMA</text>
              <text y={70 - caixaCentro.h / 2} textAnchor="middle" className="manchete">{tema.map((l, i) => <tspan key={i} x={0} dy={i ? 26 : 0}>{l}</tspan>)}</text>
            </g>
          </g>
        )}
        {acesosFios.map(corda)}
        {[...fios, ...relacoes, ...acesosFios].map(nosDo)}
        {relacoes.map((r) => <g key={`e${r.k}`} className={`placa${fora(r.de, r.para)}`} transform={`translate(${r.placa.x} ${r.placa.y})`}>
          <rect x={-r.placa.w / 2} y={-12} width={r.placa.w} height={24} rx={3} /><text y={5} textAnchor="middle">{r.nome}{r.certo && <tspan className="visto"> ✓</tspan>}</text></g>)}
        {fios.filter((f) => f.certo).map((f) => { const s = etiqueta(f.pts, 24, 24, obst); return <g key={`v${f.k}`} className={`placa selo-certo${fora(f.de, f.para)}`} transform={`translate(${s.x} ${s.y})`}><circle r={12} /><text y={6} textAnchor="middle">✓</text></g>; })}
        {arrasto && arrasto.id > 0 && <path d={caminho(solto(arrasto.de, arrasto.para))} className="fantasma" />}
        {/* O alfinete prende o papel; os fios se amarram nas bordas. */}
        {[...pontos.map((p) => ({ i: p.id, x: 0, e: papeis.get(p.id)!.e, cor: cor(p.id) })), ...gente.map((x) => ({ i: chave(x), x: x.tipo === 'organizacao' ? x.w / 2 - 14 : 0, e: x.e, cor: CORES[x.tipo === 'organizacao' ? 1 : 0] })),
          ...(pontos.length && !principal ? [{ i: CENTRO, x: 0, e: 1, cor: CORES[3] }] : [])].map((a) => (
          <g key={a.i} className={`alfinete${fora(a.i)}`} transform={`translate(${c(a.i).x + a.x} ${c(a.i).y - c(a.i).h / 2 + 10 * a.e}) scale(${a.e})`}><ellipse cx={6} cy={9} rx={9} ry={6} className="sombra" /><circle r={9} fill={a.cor} /><circle r={9} fill="url(#brilho)" /></g>))}
      </svg>
      {escolhido && !arrasto && <div className="flutua" style={lugarCartao(pos.get(escolhido.id)!, pos.get(escolhido.id)!.w / 2)}>
        <CartaoPonto key={escolhido.id} p={escolhido} todos={todos} busca={dados.ramos.filter((r: any) => r.ponto_id === escolhido.id).at(-1)} recarregar={recarregar} escolher={setSel} fechar={() => setSel(null)} />
      </div>}
      {(() => {
        const x = acesa;
        return x && !arrasto && <div className="flutua" style={lugarCartao(pos.get(chave(x))!, x.w / 2)}>
          <CartaoPessoa key={x.id} p={x} outras={(dados.pessoas as Pessoa[]).filter((o) => o.id !== x.id)} pontos={x.dela} vinculos={dados.vinculos ?? []} todos={todos} recarregar={recarregar}
            noCentro={x.principal} fixado={dados.caso.principal === x.id} centralizar={(pessoa) => fazer(() => api(`casos/${id}/centro`, 'PUT', { pessoa }), recarregar)}
            escolher={(i) => { setPessoaSel(null); setSel(i); }} fechar={() => setPessoaSel(null)} />
        </div>;
      })()}
      {elo && <div className="flutua desfazer" style={{ left: elo.x + 8, top: elo.y + 8 }}>
        <button onClick={() => { fazer(() => api(`casos/${id}/soltar`, 'POST', { de: elo.de, para: elo.para }), recarregar); setElo(null); }}>Desfazer ligação</button>
        <button onClick={() => setElo(null)}>✕</button>
      </div>}
      {mexido && <button className="flutua organizar" onClick={organizar} title="Refaz a posição de tudo. Dá para desfazer.">Organizar tudo</button>}
      {pontos.length > 1 && <button className="flutua enquadrar" onClick={enquadrar} title="Ver o quadro inteiro" aria-label="Ver o quadro inteiro">⛶</button>}
    </div>
  );
}
