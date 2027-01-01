import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerData, linhaDoTempo } from './tempo';

test('data do fato, inclusive parcial', () => {
  assert.equal(lerData('15/3/2026'), '2026-03-15');
  assert.equal(lerData('03/2026'), '2026-03');
  assert.equal(lerData('1889'), '1889');
  assert.equal(lerData('2026-02-30'), null);
  assert.equal(lerData('ontem'), null);
});

test('linha do tempo em ordem, separando o que não tem data', () => {
  const r = linhaDoTempo([{ data_fato: '2026-03' }, { data_fato: null }, { data_fato: '1889' }, { data_fato: '2026-01-02' }]);
  assert.deepEqual(r.anos.map((a) => [a.ano, a.itens.map((i) => i.data_fato)]), [['1889', ['1889']], ['2026', ['2026-01-02', '2026-03']]]);
  assert.equal(r.semData.length, 1);
});
