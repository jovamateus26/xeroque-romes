import test from 'node:test';
import assert from 'node:assert/strict';
import { aparece, chaveNome, nomesNovos, nomesDePessoa } from './pessoas';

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

test('só vira pessoa o que é nome de gente', () => {
  assert.deepEqual(nomesDePessoa('TNOnline; Delegado Jonas Avelar (Polícia Civil do Paraná)'), ['Jonas Avelar']);
  assert.deepEqual(nomesDePessoa('Família de Isis; Cláudio Dalledone'), ['Cláudio Dalledone']);
  assert.deepEqual(nomesDePessoa('Isis Victoria Mizerski'), ['Isis Victoria Mizerski']);
  for (const n of ['Adolescente', 'Menina', 'Polícia Civil do Paraná', 'G1', 'Globoplay', 'Da Redação', 'Defesa de Marcos', 'Especialista', 'PCPR', 'O Globo'])
    assert.deepEqual(nomesDePessoa(n), [], n);
});
