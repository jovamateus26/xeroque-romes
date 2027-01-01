import test from 'node:test';
import assert from 'node:assert/strict';
import { frase, quebrar, tipoDePapel } from './mural';

test('escolhe o papel pela origem', () => {
  const p = (tipo: string, ...urls: string[]) => ({ tipo, apoios: urls.map((url) => ({ url })) });
  assert.equal(tipoDePapel(p('informacao', 'https://jornal.com/a')), 'recorte');
  assert.equal(tipoDePapel(p('fala', 'https://gov.br/laudo.PDF?x=1')), 'pasta');
  assert.equal(tipoDePapel(p('informacao', 'material:3')), 'pasta');
  assert.equal(tipoDePapel(p('linha', 'https://jornal.com/a')), 'postit');
  assert.equal(tipoDePapel(p('deducao')), 'postit');
});

test('resumo: primeira frase sem citações, em poucas linhas', () => {
  assert.equal(frase('O mito existe [#3, #4]. Outra frase.'), 'O mito existe.');
  assert.deepEqual(quebrar('um dois três quatro', 6, 2), ['um', 'dois…']);
});
