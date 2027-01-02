/** Desenho do quadro: tamanho, lugar de cada papel e caminho dos fios. Conta pura, sem tela.
 *  Chaves: ponto = id, centro = 0, pessoa ou organização = -id. */
import { A_CLASSIFICAR, origens, type Apoio } from './linhas';

export type XY = { x: number; y: number };
/** x e y são o meio do papel. */
export type Caixa = XY & { w: number; h: number };
export type No = { id: number; sob: number | null; deducao: boolean; bases: number[]; w: number; h: number; pos: XY | null; peso: number };
export type Preso = { id: number; org: boolean; w: number; h: number; pos: XY | null; em: number };

export const CENTRO = 0;
const CORREDOR = 76, FOLGA = 34, VAO = 34, LADO = 14, MARGEM = 12;

/* ---------- relevância ---------- */

type Pesavel = { id: number; tipo: string; titulo?: string | null; membros?: number[]; apoios: Apoio[] };
/** Volume de material: informações dentro e fontes independentes. Não diz se é verdade. */
export function pesoDe(p: Pesavel, porId: Map<number, Pesavel>) {
  if (p.titulo === A_CLASSIFICAR) return -1;
  const dentro = p.membros ?? [];
  return dentro.length + origens([p.id, ...dentro].flatMap((i) => porId.get(i)?.apoios ?? [])).length;
}
export function escalaDe(p: Pesavel, peso: number, maior: number) {
  if (p.tipo === 'linha') return peso > 0 && peso >= maior * 0.6 ? 1.2 : 1;
  return p.tipo === 'deducao' || p.membros?.length || origens(p.apoios).length > 1 ? 1 : 0.85;
}

/* ---------- lugares ---------- */

/** Quem fica preso a um papel, em fileiras debaixo dele. Só a última ocupa o meio: nas outras passa o fio das de baixo. */
function fileiras(presos: Preso[]) {
  const fs: Preso[][] = [], orgs = presos.filter((x) => x.org), gente = presos.filter((x) => !x.org);
  const n = gente.length > 4 ? 4 : gente.length === 3 && !orgs.length ? 3 : 2;
  for (const [l, por] of [[gente, n], [orgs, 2]] as const) for (let i = 0; i < l.length; i += por) fs.push(l.slice(i, i + por));
  const lugares = new Map<number, XY>();
  let h = 0, meia = 0;
  fs.forEach((f, i) => {
    const alto = Math.max(...f.map((g) => g.h)), larga = (l: Preso[]) => l.reduce((s, g) => s + g.w + LADO, -LADO);
    const meio = Math.ceil(f.length / 2);
    let x = i === fs.length - 1 ? -larga(f) / 2 : -larga(f.slice(0, meio)) - LADO;
    f.forEach((g, j) => {
      if (i < fs.length - 1 && j === meio) x = LADO;
      lugares.set(g.id, { x: x + g.w / 2, y: h + VAO + g.h / 2 });
      meia = Math.max(meia, Math.abs(x), Math.abs(x + g.w));
      x += g.w + LADO;
    });
    h += VAO + alto;
  });
  return { lugares, w: meia * 2, h };
}

const encosta = (a: Caixa, b: Caixa, m = MARGEM) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + m && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + m;

/** O menor deslocamento, em voltas cada vez maiores, que serve. */
function emVolta(serve: (d: XY) => boolean, inicio = 0): XY {
  if (serve({ x: 0, y: 0 })) return { x: 0, y: 0 };
  for (let r = 15; r < 6000; r += 15) for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8 + inicio, d = { x: r * Math.cos(a), y: r * Math.sin(a) };
    if (serve(d)) return d;
  }
  return { x: 0, y: 0 };
}
/** Quanto o que foi solto precisa andar para não cobrir nada: quem cede é ele, não o resto. */
export const encaixar = (solto: Caixa[], resto: Caixa[]) => emVolta((d) => !solto.some((c) => resto.some((o) => encosta(o, { ...c, x: c.x + d.x, y: c.y + d.y }))));

/** O principal no meio, os assuntos dos dois lados (os de mais peso perto do meio), os ramos abrindo para fora e as deduções perto das premissas.
 *  Quem tem lugar guardado fica nele; quem chega depois entra no lugar livre mais perto do pai. */
export function posicionar(nos: No[], presos: Preso[], centro: { w: number; h: number }) {
  const saida = new Map<number, Caixa>([[CENTRO, { x: 0, y: 0, ...centro }]]);
  const porId = new Map(nos.map((n) => [n.id, n]));
  const arvore = nos.filter((n) => !n.deducao), filhos = new Map<number, No[]>();
  for (const n of arvore) if (n.sob !== null && porId.has(n.sob)) filhos.set(n.sob, [...(filhos.get(n.sob) ?? []), n]);
  const guardado = nos.some((n) => n.pos) || presos.some((x) => x.pos);
  const debaixo = new Map([CENTRO, ...nos.map((n) => n.id)].map((i) => [i, fileiras(presos.filter((x) => x.em === i && !x.pos))]));

  // O bloco é o papel com quem está preso nele. Papel já guardado não muda por causa de gente nova: ela é que procura lugar.
  const fixo = (id: number) => (id === CENTRO ? guardado : !!porId.get(id)?.pos);
  const bloco = (id: number, t: { w: number; h: number }, p: XY): Caixa => {
    const f = fixo(id) ? { w: 0, h: 0 } : debaixo.get(id)!;
    return { x: p.x, y: p.y + f.h / 2, w: Math.max(t.w, f.w), h: t.h + f.h };
  };
  const ocupados: Caixa[] = [bloco(CENTRO, centro, { x: 0, y: 0 })];
  const livre = (b: Caixa) => !ocupados.some((o) => encosta(o, b));
  /** Põe no lugar livre mais perto do pedido. */
  const por = (id: number, t: { w: number; h: number }, p: XY) => {
    const caixa = (q: XY) => (id < 0 ? { ...q, w: t.w, h: t.h } : bloco(id, t, q));
    const d = emVolta((v) => livre(caixa({ x: p.x + v.x, y: p.y + v.y })), p.x < 0 ? Math.PI : 0), q = { x: p.x + d.x, y: p.y + d.y };
    saida.set(id, { ...q, w: t.w, h: t.h });
    ocupados.push(caixa(q));
  };
  for (const n of nos) if (n.pos) por(n.id, n, n.pos);
  for (const x of presos) if (x.pos) por(-x.id, x, x.pos);

  // Cada ramo guarda, por nível, onde começa e onde acaba: os vizinhos encostam o quanto cada coluna deixa.
  type Ramo = { niveis: { t: number; b: number }[]; ys: Map<number, number> };
  const empilhar = (ramos: Ramo[]): Ramo => {
    const niveis: Ramo['niveis'] = [], ys: Ramo['ys'] = new Map();
    for (const r of ramos) {
      const desce = Math.max(-Infinity, ...r.niveis.flatMap((v, i) => (niveis[i] ? niveis[i].b - v.t : [])));
      const d = Number.isFinite(desce) ? desce : 0;
      r.niveis.forEach((v, i) => { niveis[i] = { t: Math.min(niveis[i]?.t ?? Infinity, v.t + d), b: v.b + d }; });
      for (const [id, y] of r.ys) ys.set(id, y + d);
    }
    return { niveis, ys };
  };
  const ramo = (n: No): Ramo => {
    const { niveis, ys } = empilhar((filhos.get(n.id) ?? []).map(ramo));
    const h = n.h + debaixo.get(n.id)!.h + FOLGA, t = niveis[0] ? (niveis[0].t + niveis[0].b - h) / 2 : 0;
    return { niveis: [{ t, b: t + h }, ...niveis], ys: ys.set(n.id, t + (FOLGA + n.h) / 2) };
  };
  const raizes = arvore.filter((n) => n.sob === null || !porId.has(n.sob)).sort((a, b) => b.peso - a.peso || a.id - b.id);
  const auto = new Map<number, XY>(), fila: No[] = [];
  for (const lado of [-1, 1]) {
    // Alterna os lados pelo peso, e não pela altura: abrir um ramo não troca ninguém de lado.
    const meus: No[] = [];
    raizes.filter((_, i) => (i % 2 ? 1 : -1) === lado).forEach((r, i) => (i % 2 ? meus.push(r) : meus.unshift(r)));
    const { niveis, ys } = empilhar(meus.map(ramo)), meio = niveis[0] ? (niveis[0].t + niveis[0].b) / 2 : 0;
    // Cada nível é uma coluna tão larga quanto o maior bloco dela: entre as colunas sobra corredor para os fios.
    let borda = Math.max(centro.w, debaixo.get(CENTRO)!.w) / 2 + 20;
    for (let nivel = meus; nivel.length; nivel = nivel.flatMap((n) => filhos.get(n.id) ?? [])) {
      const w = Math.max(...nivel.map((n) => Math.max(n.w, debaixo.get(n.id)!.w)));
      for (const n of nivel) { auto.set(n.id, { x: lado * (borda + CORREDOR + w / 2), y: ys.get(n.id)! - meio }); fila.push(n); }
      borda += CORREDOR + w;
    }
  }
  // O pai vem antes na fila: quem nasce de um papel que saiu do lugar nasce perto dele, para o lado de fora.
  for (const n of fila) if (!n.pos) {
    const p = auto.get(n.id)!, pai = n.sob === null ? undefined : auto.get(n.sob), agora = pai && saida.get(n.sob!)!;
    por(n.id, n, pai && agora ? { x: agora.x + (Math.sign(agora.x) || 1) * Math.abs(p.x - pai.x), y: agora.y + p.y - pai.y } : p);
  }

  for (const [em, { lugares }] of debaixo) {
    const c = saida.get(em)!;
    for (const x of presos) {
      const l = lugares.get(x.id);
      if (!l) continue;
      const p = { x: c.x + l.x, y: c.y + c.h / 2 + l.y };
      if (fixo(em)) por(-x.id, x, p); else saida.set(-x.id, { ...p, w: x.w, h: x.h });
    }
  }
  const fundura = (n: No, vistos = 0): number => (vistos > 8 ? 1 : 1 + Math.max(0, ...n.bases.map((b) => porId.get(b)).filter((b) => b?.deducao).map((b) => fundura(b!, vistos + 1))));
  const fios: XY[][] = [];
  const chao = ocupados[0].y + ocupados[0].h / 2;
  for (const { n } of nos.filter((d) => d.deducao && !d.pos).map((n) => ({ n, f: fundura(n) })).sort((a, b) => a.f - b.f || a.n.id - b.n.id)) {
    // Abaixo do centro e das deduções de que depende, no ponto livre que deixa os fios mais curtos.
    const bases = n.bases.flatMap((b) => saida.get(b) ?? []).sort((a, b) => a.x - b.x);
    const topo = Math.max(chao, ...n.bases.filter((b) => porId.get(b)?.deducao).map((b) => saida.get(b)!.y + saida.get(b)!.h / 2)) + 80 + n.h / 2;
    const papeis = [...saida.values()], lugares: (XY & { custo: number })[] = [];
    for (let y = topo; y < topo + 1500; y += 60) for (let x = -900; x <= 900; x += 60)
      if (livre({ x, y, w: n.w + 60, h: n.h + 60 })) lugares.push({ x, y, custo: bases.reduce((s, b) => s + Math.hypot(b.x - x, b.y - y), 0) });
    lugares.sort((a, b) => a.custo - b.custo);
    // Só serve o lugar aonde os fios chegam sem passar atrás de papel, e que não tapa os que já estão lá. Abaixo de tudo sempre há caminho.
    const fundo = Math.max(...papeis.map((c) => c.y + c.h / 2)) + 120 + n.h / 2, meio = bases.reduce((s, b) => s + b.x, 0) / (bases.length || 1);
    const chega = (p: XY) => {
      const d = { ...p, w: n.w, h: n.h }, l = bases.map((b, i) => rotaPremissa(b, d, i, bases.length, [...papeis, d]));
      return l.every((r) => !batidas(r, [...papeis, d])) && !fios.some((r) => batidas(r, [d])) ? l : undefined;
    };
    const p = lugares.slice(0, 25).find(chega) ?? { x: meio, y: fundo };
    fios.push(...(chega(p) ?? []));
    por(n.id, n, p);
  }

  return saida;
}

/* ---------- fios ---------- */

const quad = (a: XY, m: XY, b: XY, n: number) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, y: u * u * a.y + 2 * u * t * m.y + t * t * b.y };
});
/** Fio solto entre dois pontos, com uma leve barriga. */
export const solto = (a: XY, b: XY) => quad(a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + Math.min(26, Math.hypot(b.x - a.x, b.y - a.y) / 14) }, b, 14);
/** Caminho com as quinas arredondadas. */
function dobrado(ps: XY[]) {
  const s = [ps[0]];
  for (let i = 1; i < ps.length - 1; i++) {
    const [a, c, b] = [ps[i - 1], ps[i], ps[i + 1]], la = Math.hypot(a.x - c.x, a.y - c.y), lb = Math.hypot(b.x - c.x, b.y - c.y), r = Math.min(30, la / 2, lb / 2);
    if (r < 1) continue;
    s.push(...quad({ x: c.x + ((a.x - c.x) * r) / la, y: c.y + ((a.y - c.y) * r) / la }, c, { x: c.x + ((b.x - c.x) * r) / lb, y: c.y + ((b.y - c.y) * r) / lb }, 6));
  }
  return [...s, ps.at(-1)!];
}
export const caminho = (ps: XY[]) => ps.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');

/** O trecho passa por dentro do papel? A borda não conta: é nela que o fio se prende. */
function corta(a: XY, b: XY, c: Caixa) {
  let t0 = 0, t1 = 1;
  for (const [o, d, min, max] of [[a.x, b.x - a.x, c.x - c.w / 2 + 3, c.x + c.w / 2 - 3], [a.y, b.y - a.y, c.y - c.h / 2 + 3, c.y + c.h / 2 - 3]]) {
    if (Math.abs(d) < 1e-9) { if (o <= min || o >= max) return false; continue; }
    const p = (min - o) / d, q = (max - o) / d;
    t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q));
    if (t0 >= t1) return false;
  }
  return true;
}
/** Quantos papéis o fio atravessa. */
export const batidas = (ps: XY[], papeis: Caixa[]) => papeis.filter((c) => ps.some((p, i) => i > 0 && corta(ps[i - 1], p, c))).length;

/** O primeiro caminho livre; se nenhum for, o que atravessa menos papéis. */
function melhor(opcoes: Iterable<XY[]>, papeis: Caixa[]) {
  let bom: XY[] = [], menos = Infinity;
  for (const o of opcoes) {
    const n = batidas(o, papeis);
    if (n < menos) { bom = o; menos = n; }
    if (!n) break;
  }
  return bom;
}

/** Onde cada fio sai da lateral do pai, na ordem da altura de quem ele alcança: assim não se cobrem nem se cruzam. */
export function saidas(nos: { id: number; sob: number | null; deducao: boolean }[], lugar: Map<number, Caixa>) {
  const grupos = new Map<string, number[]>(), dy = new Map<number, number>();
  for (const n of nos) if (!n.deducao) {
    const pai = n.sob !== null && lugar.has(n.sob) ? n.sob : CENTRO, k = `${pai}:${lugar.get(n.id)!.x > lugar.get(pai)!.x}`;
    grupos.set(k, [...(grupos.get(k) ?? []), n.id]);
  }
  for (const g of grupos.values()) g.sort((a, b) => lugar.get(a)!.y - lugar.get(b)!.y).forEach((id, i) => dy.set(id, (i - (g.length - 1) / 2) * Math.min(0.18, 0.6 / g.length)));
  return dy;
}

/** Fio entre dois papéis, de borda a borda. `dy` e `dya` deslocam a ponta na lateral, para os fios não se cobrirem; `faixa` afasta quem contorna pelo mesmo lado. */
export function rota(a: Caixa, b: Caixa, papeis: Caixa[], dy = 0, dya = dy, faixa = 0) {
  const s = Math.sign(b.x - a.x) || 1;
  const lateral = (c: Caixa, l: number) => ({ x: c.x + (l * c.w) / 2, y: c.y + (c === a ? dya : dy) * c.h });
  const ponta = (c: Caixa, l: number) => ({ x: c.x, y: c.y + (l * c.h) / 2 });
  function* opcoes() {
    const vao = Math.abs(b.x - a.x) - (a.w + b.w) / 2;
    if (vao > 20) {
      const p = lateral(a, s), q = lateral(b, -s);
      yield solto(p, q);
      const c = Math.min(80, vao) / 2; // a curva cabe num corredor entre colunas
      for (let d = c; d <= vao - c + 1; d += 20) {
        const x = q.x - s * d, m = { x, y: (p.y + q.y) / 2 };
        yield [p, ...quad({ x: x - s * c, y: p.y }, { x: x - (s * c) / 3, y: p.y }, m, 7), ...quad(m, { x: x + (s * c) / 3, y: q.y }, { x: x + s * c, y: q.y }, 7), q];
      }
    } else {
      const v = Math.sign(b.y - a.y) || 1;
      // Vizinhos quase encostados: o fio direto não se veria, então vai pelo lado.
      if (Math.abs(b.y - a.y) - (a.h + b.h) / 2 > 60) yield solto(ponta(a, v), ponta(b, -v));
    }
    const fora = Math.sign(a.x + b.x) || 1;
    for (let k = 0; k < 24; k++) {
      for (const l of [fora, -fora]) {
        const p = lateral(a, l), q = lateral(b, l), x = (l > 0 ? Math.max(p.x, q.x) : Math.min(p.x, q.x)) + l * (36 + faixa + k * 25);
        yield dobrado([p, { x, y: p.y }, { x, y: q.y }, q]);
      }
      for (const l of [-1, 1]) {
        const p = ponta(a, l), q = ponta(b, l), y = (l > 0 ? Math.max(p.y, q.y) : Math.min(p.y, q.y)) + l * (17 + faixa + k * 25);
        yield dobrado([p, { x: p.x, y }, { x: q.x, y }, q]);
      }
    }
  }
  return melhor(opcoes(), papeis);
}

/** Da premissa `i` de `n` até a dedução: sai da lateral, desce pelo corredor e entra por cima. */
export function rotaPremissa(a: Caixa, d: Caixa, i: number, n: number, papeis: Caixa[]) {
  const topo = d.y - d.h / 2;
  if (topo < a.y + a.h / 2 + 50) return rota(a, d, papeis, 0.28);
  const fim = { x: d.x + (i - (n - 1) / 2) * Math.min(44, d.w / (n + 1)), y: topo }, y = topo - 30 - (i % 4) * 12, perto = Math.sign(d.x - a.x) || 1;
  function* opcoes() {
    yield solto({ x: a.x, y: a.y + a.h / 2 }, fim);
    for (let k = 0; k < 40; k++) for (const l of [perto, -perto]) {
      const p = { x: a.x + (l * a.w) / 2, y: a.y + a.h * 0.28 }, x = p.x + l * (24 + i * 9 + k * 25);
      yield dobrado([p, { x, y: p.y }, { x, y }, { x: fim.x, y }, fim]);
    }
  }
  return melhor(opcoes(), papeis);
}

/** De um papel a quem está preso debaixo dele: desce pelo meio e abre para o lado. */
export function rotaPreso(a: Caixa, g: Caixa, papeis: Caixa[]) {
  const topo = g.y - g.h / 2, base = a.y + a.h / 2;
  const reto = topo > base && topo - base < 450 && Math.abs(g.x - a.x) < 320 ? dobrado([{ x: a.x, y: base }, { x: a.x, y: topo - VAO / 2 }, { x: g.x, y: topo - VAO / 2 }, { x: g.x, y: topo }]) : null;
  return reto && !batidas(reto, papeis) ? reto : rota(a, g, papeis);
}

/** Lugar da etiqueta no fio: o mais perto do meio que não cobre nada. */
export function etiqueta(ps: XY[], w: number, h: number, ocupados: Caixa[]): Caixa {
  const pts = ps.slice(1).flatMap((p, i) => { const a = ps[i], n = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 12)); return Array.from({ length: n }, (_, k) => ({ x: a.x + ((p.x - a.x) * k) / n, y: a.y + ((p.y - a.y) * k) / n })); });
  const meio = pts.length >> 1, ordem = pts.map((p, i) => ({ p, d: Math.abs(i - meio) })).sort((a, b) => a.d - b.d);
  const achado = ordem.find(({ p }) => !ocupados.some((o) => encosta(o, { ...p, w, h }, 2)))?.p ?? pts[meio] ?? ps[0];
  return { ...achado, w, h };
}
