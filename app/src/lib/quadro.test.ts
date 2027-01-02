import test from 'node:test';
import assert from 'node:assert/strict';
import { batidas, CENTRO, encaixar, escalaDe, etiqueta, pesoDe, posicionar, rota, rotaPremissa, rotaPreso, saidas, type Caixa, type No, type Preso } from './quadro';

/** Sorteio repetível: o mesmo número dá sempre o mesmo quadro. */
function quadro(semente: number, arrastados: number) {
  let s = semente * 7919 + 1;
  const r = (n: number) => (s = (s * 48271) % 2147483647) % n;
  const nos: No[] = [], presos: Preso[] = [], total = 4 + r(30);
  for (let id = 1; id <= total; id++) {
    const sob = id <= 2 + (semente % 6) ? null : 1 + r(id - 1);
    nos.push({ id, sob, deducao: false, bases: [], w: 190 + r(110), h: 70 + r(130), pos: null, peso: r(12) });
  }
  for (let id = total + 1; id <= total + r(4); id++) nos.push({ id, sob: null, deducao: true, bases: [1 + r(total), 1 + r(total)], w: 250, h: 160, pos: null, peso: 0 });
  for (let id = 1; id <= r(16); id++) { const org = r(2) === 1; presos.push({ id, org, w: org ? 176 : 114, h: org ? 80 : 150, pos: null, em: r(total + 1) }); }
  for (let i = 0; i < arrastados; i++) nos[r(nos.length)].pos = { x: r(1600) - 800, y: r(1200) - 600 };
  if (arrastados && presos.length) presos[0].pos = { x: r(400) - 200, y: r(400) - 200 };
  return { nos, presos, lugar: posicionar(nos, presos, { w: 240, h: 300 }) };
}
const cobre = (a: Caixa, b: Caixa) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

test('nenhum papel fica sobre outro, mesmo com itens arrastados', () => {
  for (let s = 1; s <= 150; s++) for (const arrastados of [0, 3]) {
    const { nos, presos, lugar } = quadro(s, arrastados), l = [...lugar];
    assert.equal(l.length, nos.length + presos.length + 1);
    for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) assert.ok(!cobre(l[i][1], l[j][1]), `quadro ${s} (${arrastados}): ${l[i][0]} sobre ${l[j][0]}`);
  }
});

test('na organização automática nenhum fio passa atrás de papel', () => {
  for (let s = 1; s <= 150; s++) {
    const { nos, presos, lugar } = quadro(s, 0), papeis = [...lugar.values()], de = (i: number) => lugar.get(i)!, dy = saidas(nos, lugar);
    for (const n of nos.filter((x) => !x.deducao)) assert.equal(batidas(rota(de(n.sob ?? CENTRO), de(n.id), papeis, 0, dy.get(n.id)), papeis), 0, `quadro ${s}: fio de ${n.id}`);
    for (const x of presos) assert.equal(batidas(rotaPreso(de(x.em), de(-x.id), papeis), papeis), 0, `quadro ${s}: fio da pessoa ${x.id}`);
    for (const d of nos.filter((x) => x.deducao)) [...d.bases].sort((a, b) => de(a).x - de(b).x).forEach((b, i) => assert.equal(batidas(rotaPremissa(de(b), de(d.id), i, 2, papeis), papeis), 0, `quadro ${s}: premissa ${b} de ${d.id}`));
  }
});

test('o arrastado fica onde foi deixado; em cima do centro, encosta ao lado', () => {
  const no = (id: number, pos: No['pos']): No => ({ id, sob: null, deducao: false, bases: [], w: 250, h: 150, pos, peso: 0 });
  const l = posicionar([no(1, { x: 900, y: 50 }), no(2, { x: 20, y: 10 })], [], { w: 240, h: 300 });
  assert.deepEqual([l.get(1)!.x, l.get(1)!.y], [900, 50]);
  assert.ok(!cobre(l.get(2)!, l.get(CENTRO)!) && Math.hypot(l.get(2)!.x, l.get(2)!.y) < 400);
});

test('quadro guardado não se mexe, e quem chega depois nasce perto do pai', () => {
  for (let s = 1; s <= 60; s++) {
    const { nos, presos, lugar } = quadro(s, 0), pos = (i: number) => ({ x: Math.round(lugar.get(i)!.x) + 0, y: Math.round(lugar.get(i)!.y) + 0 });
    const guardados = nos.map((n) => ({ ...n, pos: pos(n.id) })), gente = presos.map((x) => ({ ...x, pos: pos(-x.id) })), pai = guardados.find((n) => !n.deducao)!;
    const novo: No = { id: 999, sob: pai.id, deducao: false, bases: [], w: 200, h: 100, pos: null, peso: 50 };
    const depois = posicionar([...guardados, novo], [...gente, { id: 999, org: false, w: 114, h: 150, pos: null, em: pai.id }], { w: 240, h: 300 });
    for (const i of lugar.keys()) assert.deepEqual([depois.get(i)!.x, depois.get(i)!.y], [pos(i).x, pos(i).y], `quadro ${s}: ${i} saiu do lugar`);
    for (const i of [999, -999]) assert.ok(Math.hypot(depois.get(i)!.x - pai.pos.x, depois.get(i)!.y - pai.pos.y) < 1500, `quadro ${s}: ${i} longe do pai`);
  }
});

test('o que é solto em cima de outro cede, e no lugar livre não anda', () => {
  const c = { x: 0, y: 0, w: 100, h: 100 }, d = encaixar([{ ...c, x: 20 }, { ...c, x: 140 }], [c]);
  assert.ok(!cobre({ ...c, x: 20 + d.x, y: d.y }, c) && !cobre({ ...c, x: 140 + d.x, y: d.y }, c));
  assert.deepEqual(encaixar([{ ...c, x: 300 }], [c]), { x: 0, y: 0 });
});

test('mais material: papel maior e mais perto do meio', () => {
  const a = (url: string) => ({ url, repete: null, origem: 'web' });
  const l = [{ id: 1, tipo: 'linha', membros: [3, 4], apoios: [] }, { id: 2, tipo: 'linha', membros: [5], apoios: [] },
    { id: 3, tipo: 'informacao', apoios: [a('https://um.com/a'), a('https://dois.com/a')] }, { id: 4, tipo: 'informacao', apoios: [a('https://um.com/b')] }, { id: 5, tipo: 'informacao', apoios: [a('https://um.com/c')] }];
  const porId = new Map(l.map((p) => [p.id, p])), peso = l.map((p) => pesoDe(p, porId));
  assert.deepEqual(peso.slice(0, 2), [4, 2]);
  assert.deepEqual(l.map((p, i) => escalaDe(p, peso[i], 4)), [1.2, 1, 1, 0.85, 0.85]);
  assert.equal(pesoDe({ id: 9, tipo: 'linha', titulo: 'A classificar', membros: [3], apoios: [] }, porId), -1);
});

test('a etiqueta foge dos papéis', () => {
  const papel = { x: 200, y: 0, w: 120, h: 60 };
  assert.ok(!cobre(etiqueta([{ x: 0, y: 0 }, { x: 400, y: 0 }], 60, 20, [papel]), papel));
});
