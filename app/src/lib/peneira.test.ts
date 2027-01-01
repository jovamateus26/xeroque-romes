import { test } from 'node:test';
import assert from 'node:assert/strict';
import { citacoes, conferir, criterios, nomeCompleto, paragrafos, pontuar, semelhanca } from './peneira';

test('atribui só quando há nome ligado à fala', () => {
  assert.equal(citacoes('“The bridge will stay open all year,” said Jane Roe on Tuesday.')[0].quem, 'Jane Roe');
  assert.equal(citacoes('Jane Roe wrote on X: “the bridge will stay open all year”.')[0].quem, 'Jane Roe');
  assert.equal(citacoes('O porta-voz João da Silva disse que "a ponte não vai fechar neste ano".')[0].quem, 'João da Silva');
  assert.equal(citacoes('He said “the bridge will stay open all year”.')[0].quem, null);
  assert.equal(citacoes('O filme "007 - Os Diamantes São Eternos" saiu.').length, 0);
});

test('conferência literal e tipográfica', () => {
  assert.equal(conferir('a  “b” c', 'x a  “b” c y'), 'literal');
  assert.equal(conferir('a "b" c', 'x a “b” c y'), 'literal_apos_tipografia');
  assert.equal(conferir('outra coisa', 'x a b y'), 'nao_confere');
});

test('peneira: palavra inteira e posições', () => {
  const c = criterios('A padaria vai fechar em Londrina', ['ia']);
  assert.ok(pontuar('A padaria de Londrina vai fechar.', c).pontos > 0);
  assert.equal(pontuar('Ele teria viajado ontem.', c).pontos, 0);
  const texto = 'Um parágrafo curto.\nOutro parágrafo, também curto.';
  for (const p of paragrafos(texto)) assert.equal(texto.slice(p.inicio, p.inicio + p.texto.length), p.texto);
  assert.equal(semelhanca('the bridge will stay open all year long', 'will stay open all year'), 1);
});

test('completa o nome só sem ambiguidade', () => {
  assert.equal(nomeCompleto('Maria', 'Maria Teixeira falou. “x,” Maria wrote.'), 'Maria Teixeira');
  assert.equal(nomeCompleto('Maria', 'Maria Teixeira e Maria Campos'), 'Maria');
});
