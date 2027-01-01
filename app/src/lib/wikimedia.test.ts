import test from 'node:test';
import assert from 'node:assert/strict';
import { lerEntidade } from './wikimedia';

const v = (value: unknown) => [{ mainsnak: { datavalue: { value } } }];

test('lê pessoa e ignora desambiguação', () => {
  const p = lerEntidade({ id: 'Q937', labels: { pt: { value: 'Albert Einstein' } }, descriptions: { en: { value: 'physicist' } },
    claims: { P31: v({ id: 'Q5' }), P18: v('E.jpg'), P569: v({ time: '+1879-03-14T00:00:00Z' }) }, sitelinks: { ptwiki: { title: 'Albert Einstein' } } })!;
  assert.deepEqual([p.nome, p.descricao, p.nascimento, p.arquivo, p.wikipedia],
    ['Albert Einstein', 'physicist', '1879', 'E.jpg', 'https://pt.wikipedia.org/wiki/Albert_Einstein']);
  assert.equal(lerEntidade({ id: 'Q1', claims: { P31: v({ id: 'Q4167410' }) } }), null);
});
