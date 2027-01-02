/** Desenho do quadro: tamanho, lugar de cada papel e caminho dos fios. Conta pura, sem tela.
 *  Chaves: ponto = id, centro = 0, pessoa ou organização = -id. */
import { A_CLASSIFICAR, origens, type Apoio } from './linhas';

export type XY = { x: number; y: number };
/** x e y são o meio do papel. */
export type Caixa = XY & { w: number; h: number };
export type No = { id: number; sob: number | null; deducao: boolean; bases: number[]; w: number; h: number; pos: XY | null; peso: number };
export type Preso = { id: number; org: boolean; w: number; h: number; pos: XY | null; em: number };

export const CENTRO = 0;
const CORREDOR = 120, FOLGA = 34, VAO = 34, LADO = 14, MARGEM = 12;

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

/** O principal no meio, os assuntos dos dois lados (os de mais peso perto do meio), os ramos abrindo para fora e as deduções embaixo.
 *  O que foi arrastado fica onde está, a não ser em cima de outro; o resto desvia. */
export function posicionar(nos: No[], presos: Preso[], centro: { w: number; h: number }) {
  const saida = new Map<number, Caixa>([[CENTRO, { x: 0, y: 0, ...centro }]]);
  const porId = new Map(nos.map((n) => [n.id, n]));
  const arvore = nos.filter((n) => !n.deducao), filhos = new Map<number, No[]>();
  for (const n of arvore) if (n.sob !== null && porId.has(n.sob)) filhos.set(n.sob, [...(filhos.get(n.sob) ?? []), n]);
  const debaixo = new Map([CENTRO, ...nos.map((n) => n.id)].map((i) => [i, fileiras(presos.filter((x) => x.em === i && !x.pos))]));

  // O bloco é o papel com quem está preso nele.
  const bloco = (id: number, t: { w: number; h: number }, p: XY): Caixa => {
    const f = debaixo.get(id)!;
    return { x: p.x, y: p.y + f.h / 2, w: Math.max(t.w, f.w), h: t.h + f.h };
  };
  const ocupados: Caixa[] = [bloco(CENTRO, centro, { x: 0, y: 0 })];
  const livre = (b: Caixa) => !ocupados.some((o) => encosta(o, b));
  const fixar = (id: number, t: { w: number; h: number }, p: XY) => {
    saida.set(id, { ...p, w: t.w, h: t.h });
    ocupados.push(bloco(id, t, p));
  };
  /** O lugar livre mais perto do pedido, em volta dele. */
  const perto = (id: number, t: { w: number; h: number }, p: XY): XY => {
    const cabe = (q: XY) => livre(debaixo.has(id) ? bloco(id, t, q) : { ...q, w: t.w, h: t.h });
    if (cabe(p)) return p;
    for (let r = 15; r < 6000; r += 15) for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8 + (p.x < 0 ? Math.PI : 0), q = { x: p.x + r * Math.cos(a), y: p.y + r * Math.sin(a) };
      if (cabe(q)) return q;
    }
    return p;
  };
  for (const n of nos) if (n.pos) fixar(n.id, n, perto(n.id, n, n.pos));
  for (const x of presos) if (x.pos) {
    const p = perto(-x.id, x, x.pos), c = { ...p, w: x.w, h: x.h };
    saida.set(-x.id, c); ocupados.push(c);
  }

  const proprio = (n: No) => (n.pos ? 0 : n.h + debaixo.get(n.id)!.h + FOLGA);
  const abaixo = (n: No): number => (filhos.get(n.id) ?? []).reduce((s, f) => s + alto(f), 0);
  const alto = (n: No): number => Math.max(proprio(n), abaixo(n));
  const raizes = arvore.filter((n) => n.sob === null || !porId.has(n.sob)).sort((a, b) => b.peso - a.peso || a.id - b.id);
  const auto: { n: No; f: number; p: XY }[] = [];
  for (const lado of [-1, 1]) {
    // Alterna os lados pelo peso, e não pela altura: abrir um ramo não troca ninguém de lado.
    const meus: No[] = [];
    raizes.filter((_, i) => (i % 2 ? 1 : -1) === lado).forEach((r, i) => (i % 2 ? meus.push(r) : meus.unshift(r)));
    // Cada nível é uma coluna tão larga quanto o maior bloco dela: entre as colunas sobra corredor para os fios.
    const largura: number[] = [];
    const medir = (n: No, f: number) => {
      largura[f] = Math.max(largura[f] ?? 0, n.pos ? 0 : Math.max(n.w, debaixo.get(n.id)!.w));
      for (const c of filhos.get(n.id) ?? []) medir(c, f + 1);
    };
    for (const r of meus) medir(r, 0);
    let borda = ocupados[0].w / 2;
    const coluna = largura.map((w) => { const x = borda + CORREDOR + w / 2; borda += CORREDOR + w; return x * lado; });
    const por = (n: No, f: number, topo: number) => {
      const h = alto(n);
      if (!n.pos) auto.push({ n, f, p: { x: coluna[f], y: topo + (h - proprio(n) + FOLGA + n.h) / 2 } });
      let y = topo + (h - abaixo(n)) / 2;
      for (const c of filhos.get(n.id) ?? []) { por(c, f + 1, y); y += alto(c); }
    };
    let y = -meus.reduce((s, r) => s + alto(r), 0) / 2;
    for (const r of meus) { por(r, 0, y); y += alto(r); }
  }
  // Desvia só na vertical, para não sair da coluna, e leva o ramo junto.
  const desvio = new Map<number, number>();
  let fundo = ocupados[0].y + ocupados[0].h / 2;
  for (const { n, p } of auto.sort((a, b) => a.f - b.f || Math.abs(a.p.y) - Math.abs(b.p.y))) {
    const quer = p.y + (desvio.get(n.sob ?? CENTRO) ?? 0);
    let y = quer;
    for (let i = 1; !livre(bloco(n.id, n, { x: p.x, y })) && i < 800; i++) y = quer + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15;
    desvio.set(n.id, y - p.y);
    fixar(n.id, n, { x: p.x, y });
    const b = ocupados.at(-1)!;
    fundo = Math.max(fundo, b.y + b.h / 2);
  }

  const fundura = (n: No, vistos = 0): number => (vistos > 8 ? 1 : 1 + Math.max(0, ...n.bases.map((b) => porId.get(b)).filter((b) => b?.deducao).map((b) => fundura(b!, vistos + 1))));
  for (const { n, f } of nos.filter((d) => d.deducao && !d.pos).map((n) => ({ n, f: fundura(n) })).sort((a, b) => a.f - b.f || a.n.id - b.n.id)) {
    const xs = n.bases.flatMap((b) => saida.get(b)?.x ?? []);
    const meio = xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0, y = fundo + 120 + n.h / 2 + (f - 1) * 300;
    let x = meio;
    for (let i = 1; !livre({ x, y, w: n.w + 40, h: n.h }) && i < 400; i++) x = meio + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 30;
    fixar(n.id, n, { x, y });
  }

  for (const [em, { lugares }] of debaixo) {
    const c = saida.get(em)!;
    for (const x of presos) { const l = lugares.get(x.id); if (x.em === em && l) saida.set(-x.id, { x: c.x + l.x, y: c.y + c.h / 2 + l.y, w: x.w, h: x.h }); }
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
  const reto = topo > base ? dobrado([{ x: a.x, y: base }, { x: a.x, y: topo - VAO / 2 }, { x: g.x, y: topo - VAO / 2 }, { x: g.x, y: topo }]) : null;
  return reto && !batidas(reto, papeis) ? reto : rota(a, g, papeis);
}

/** Lugar da etiqueta no fio: o mais perto do meio que não cobre nada. */
export function etiqueta(ps: XY[], w: number, h: number, ocupados: Caixa[]): Caixa {
  const pts = ps.slice(1).flatMap((p, i) => { const a = ps[i], n = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 12)); return Array.from({ length: n }, (_, k) => ({ x: a.x + ((p.x - a.x) * k) / n, y: a.y + ((p.y - a.y) * k) / n })); });
  const meio = pts.length >> 1, ordem = pts.map((p, i) => ({ p, d: Math.abs(i - meio) })).sort((a, b) => a.d - b.d);
  const achado = ordem.find(({ p }) => !ocupados.some((o) => encosta(o, { ...p, w, h }, 2)))?.p ?? pts[meio] ?? ps[0];
  return { ...achado, w, h };
}
