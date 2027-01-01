import test from 'node:test';
import assert from 'node:assert/strict';
import { aparece, chaveNome, nomesNovos } from './pessoas';

test('não repete nomes por acento, caixa ou apelido já juntado', () => {
  const novos = nomesNovos(['José Silva', 'jose  silva', 'Zé', null, ' ', 'Ana'], [{ apelidos: [chaveNome('Zé')] }]);
  assert.deepEqual(novos.map((n) => n.nome), ['José Silva', 'Ana']);
});

test('liga pelo autor ou pelo nome inteiro no texto', () => {
  assert.ok(aparece(['ana lima'], { quem: 'Ana Lima' }));
  assert.ok(aparece(['ana lima'], { texto: 'Segundo Ana Lima, nada houve.' }));
  assert.ok(!aparece(['ana'], { texto: 'A banana acabou' }));
  assert.ok(!aparece(['ana lima'], { texto: 'Mariana Lima falou' }));
});
