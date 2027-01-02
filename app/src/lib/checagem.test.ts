import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checar, confirmado, fontesIndependentes } from './checagem';
import { lerFicha, vencido } from './ficha';
import { lerJson } from './ia';

const a = (url: string, texto: string, mais = {}) => ({ url, texto, ...mais });
const A = a('https://jornal-um.com/x', 'O prefeito anunciou a obra na praça central nesta terça.', { como_sabe: 'viu', publicado_em: '2026-03-01' });
const B = a('https://outro.org/y', 'Moradores relatam que máquinas chegaram ao bairro pela manhã.', { como_sabe: 'ouviu' });

test('reportagem circular conta uma vez', () => {
  assert.equal(fontesIndependentes([A, a('https://copia.net/z', A.texto)]), 1);
  assert.equal(fontesIndependentes([A, { ...B, repete: 'Jornal Um' }]), 1);
  assert.equal(fontesIndependentes([A, B]), 2);
});

test('sugestão da nota do conteúdo', () => {
  assert.equal(checar([A, B], false).sugestao[0], 1);
  assert.equal(checar([A], false).sugestao[0], 2);
  assert.equal(checar([B], false).sugestao[0], 3);
  assert.equal(checar([A, B], true).sugestao[0], 4);
  assert.equal(checar([a('https://x.com/1', 'algo')], false).sugestao[0], 6);
  assert.match(checar([A, { ...B, publicado_em: '2027-01-01' }], false).alertas.join(), /antigo/);
});

test('JSON com conversa em volta', () => {
  assert.deepEqual(lerJson('<think>{x}</think>Segue:\n```json\n{"ok":true}\n```'), { ok: true });
});

test('linha contínua só com A1, A2, B1 ou B2', () => {
  const p = (id: number, f: string | null, c: number | null, mais = {}) => ({ id, tipo: 'informacao', bases: [] as number[], nota_fonte: f, nota_conteudo: c, ...mais });
  const todos = [p(1, 'B', 2, { linhaDe: 3 }), p(2, 'F', 1, { linhaDe: 3 }), p(3, null, null, { tipo: 'linha' }), p(4, null, null, { tipo: 'deducao', bases: [1, 2] })];
  assert.equal(confirmado(1, todos, new Set([1, 2])), true);
  assert.equal(confirmado(2, todos, new Set([1, 2])), false);
  assert.equal(confirmado(3, todos, new Set([1, 2])), false);
  assert.equal(confirmado(3, todos, new Set([1])), true);
  assert.equal(confirmado(4, todos, new Set([1, 2])), false);
  // sublinha sem confirmação derruba a linha de cima
  const sub = p(5, 'F', 6, { e_linha: true, linhaDe: 5, sob: 1 });
  assert.equal(confirmado(3, [...todos, sub], new Set([1, 5])), false);
  assert.equal(confirmado(3, [...todos, { ...sub, nota_fonte: 'A', nota_conteudo: 1 }], new Set([1, 5])), true);
});

test('ficha só aceita o conhecido', () => {
  assert.deepEqual(lerFicha({ perfil: 'detetive', finalidade: ' x ', intruso: 'y' }, ['detetive']), { perfil: 'detetive', finalidade: 'x' });
  assert.equal(lerFicha({ perfil: 'constructor', escopo: '  ' }, ['detetive']), null);
});

test('prazo de guarda vence só depois do dia, no horário de Brasília', () => {
  const noite = new Date('2027-03-11T02:00:00Z'); // ainda dia 10 em Brasília
  assert.equal(vencido({ guardar_ate: '2027-03-09' }, noite), true);
  assert.equal(vencido({ guardar_ate: '2027-03-10' }, noite), false);
  assert.equal(vencido({}, noite), false);
  assert.equal(vencido(null, noite), false);
});
