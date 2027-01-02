import test from 'node:test';
import assert from 'node:assert/strict';
import { aparece, chaveNome, escolherCentro, nomesNovos, nomesDePessoa, organizacao, organizacoesDe, ramoDe } from './pessoas';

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
  assert.deepEqual(nomesDePessoa('Portal Exemplo; Delegado João Modelo (Polícia Civil do Paraná)'), ['João Modelo']);
  assert.deepEqual(nomesDePessoa('Família de Ana; Carlos Exemplo'), ['Carlos Exemplo']);
  assert.deepEqual(nomesDePessoa('Maria Vitória Fictícia'), ['Maria Vitória Fictícia']);
  for (const n of ['Adolescente', 'Menina', 'Polícia Civil do Paraná', 'G1', 'Globoplay', 'Da Redação', 'Defesa de José', 'Especialista', 'PCPR', 'O Globo',
    'TV Exemplo (citado pelo exemplo.com.br); Sesp (Secretaria da Segurança Pública)', 'Rede Globo', 'Canal Record', '1º Batalhão da Polícia Militar'])
    assert.deepEqual(nomesDePessoa(n), [], n);
});

test('organização sai da autoria com a sigla, sem levar gente nem papel genérico', () => {
  const o = organizacoesDe('TV Exemplo (citado pelo exemplo.com.br); Sesp (Secretaria da Segurança Pública)');
  assert.deepEqual(o.map((x) => x.chaves), [['tv exemplo'], ['sesp', 'secretaria da seguranca publica']]);
  assert.deepEqual(organizacoesDe('Polícia Civil do Paraná (PCPR)')[0].chaves, ['policia civil do parana', 'pcpr']);
  for (const n of ['Delegado João Modelo (Polícia Civil)', 'Família de Ana', 'Defesa de José', 'Ana Lima', 'Da Redação']) assert.deepEqual(organizacoesDe(n), [], n);
  assert.equal(organizacao('exemplo.com.br'), null);
  assert.deepEqual(['TV Exemplo', 'Polícia Civil', 'Construtora Modelo'].map((n) => ramoDe(n).classe), ['imprensa', 'publico', 'outra']);
});

test('centro: escolha sua, depois o pedido, os termos, o mais citado e, por fim, o tema', () => {
  const g = [{ id: 1, apelidos: ['bia modelo'], n: 9 }, { id: 2, apelidos: ['ana lima'], n: 2 }, { id: 3, apelidos: ['caio unico'], n: 1 }];
  const termos = [{ termos: ['menina', 'Ana Lima'] }];
  assert.equal(escolherCentro(g, { quem: ['Ana Lima'] }, 3)?.id, 3);
  assert.equal(escolherCentro(g, { quem: ['Ana Lima'], elementos: [{ termos: ['Bia Modelo'] }] }, null)?.id, 2);
  assert.equal(escolherCentro(g, { quem: ['Adolescente'], elementos: termos }, null)?.id, 2);
  assert.equal(escolherCentro(g, { quem: ['Caio Único'] }, null)?.id, 1);
  assert.equal(escolherCentro(g, null, 99)?.id, 1);
  assert.equal(escolherCentro([g[2]], { quem: ['Caio Único'] }, null), undefined);
});
