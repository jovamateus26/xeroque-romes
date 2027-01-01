import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerLimite } from './limite';

test('limite por minuto: vazio é sem limite, lixo é recusado', () => {
  assert.equal(lerLimite('30'), 30);
  assert.equal(lerLimite(''), null);
  for (const v of ['0', '-1', '2.5', 'abc', '5000']) assert.equal(lerLimite(v), undefined);
});
