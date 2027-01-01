import { test } from 'node:test';
import assert from 'node:assert/strict';
import { balanco, chaveUrl, consultaValida, type PontoB, arrumar, usados } from './linhas';
import { consultaDoCodigo, lista, montar, nomesProprios, semMoldura } from './entendimento';

const elementos = [{ nome: 'padaria', termos: ['padaria', 'bakery'] }, { nome: 'fechar', termos: ['fechar', 'close'] }];

test('busca nova não pode perder o centro', () => {
  assert.ok(consultaValida('bakery will close downtown', elementos));
  assert.ok(!consultaValida('prefeitura vai fechar ruas', elementos));
});

test('mesma página com parâmetros é uma só', () => {
  assert.equal(chaveUrl('https://www.site.example/a/?utm_source=x'), chaveUrl('https://site.example/a?ac=1'));
});

const p = (id: number, apoios: PontoB['apoios'], extra: Partial<PontoB> = {}): PontoB =>
  ({ id, ativo: true, estado: 'sugerido', tipo: 'informacao', quem: null, quem_confirmado: false, bases: [], apoios, ...extra });

test('quem repete outro veículo não conta como fonte nova', () => {
  const a = { url: 'https://jornal.example/1', repete: null, origem: 'busca' };
  const b = { url: 'https://outro.example/2', repete: 'Jornal', origem: 'busca' };
  const r = balanco([p(1, [a, b]), p(2, [{ url: 'https://c.example', repete: null, origem: 'busca' }], { ativo: false })]);
  assert.equal(r.independentes, 1);
  assert.match(r.avisos[0], /mesma origem/);
  assert.deepEqual(r.ativos, [1]);
});

test('dedução cai quando uma base é desligada, e a leitura muda a chave', () => {
  const d = p(3, [], { tipo: 'deducao', bases: [1, 2] });
  assert.equal(balanco([p(1, []), p(2, []), d]).chave, '1,2,3.0(1+2)');
  assert.notEqual(balanco([p(1, []), p(2, []), { ...d, leitura: 1 }]).chave, '1,2,3.0(1+2)');
  assert.deepEqual(balanco([p(1, []), p(2, [], { ativo: false }), d]).ativos, [1]);
});

test('entendimento funciona sem a IA', () => {
  const frase = 'É verdade que: Um post afirma que a Padaria Aurora vai fechar em Londrina.';
  assert.equal(semMoldura(frase).startsWith('Um post'), true);
  assert.deepEqual(nomesProprios(semMoldura(frase)), ['Padaria Aurora', 'Londrina']);
  assert.match(consultaDoCodigo(semMoldura(frase)), /Padaria Aurora Londrina/);
  const e = montar(frase, null, { consultas: [], termos: [] });
  assert.ok(e.elementos.length >= 2 && e.consultas.length >= 1);
  assert.deepEqual(lista(['não informado', '"Londrina"', 'londrina']), ['Londrina']);
});

test('um pai por ponto: fechar guarda o ramo, desligar corta o ramo, promover não muda o pai', () => {
  const no = (id: number, o: object) => ({ id, ativo: true, estado: 'sugerido', tipo: 'informacao', quem: null, quem_confirmado: false, apoios: [], bases: [], titulo: null, aberto: false, ...o });
  const base = [no(1, { tipo: 'linha', e_linha: true, titulo: 'Assunto' }), no(2, { tipo: 'linha', e_linha: true, titulo: 'A classificar' }),
    no(3, { linha: 1 }), no(4, { linha: 1, de_info: 3 }), no(5, {})];
  const a = arrumar(base);
  assert.deepEqual(a.find((p) => p.id === 1)!.membros, [3, 4]);
  assert.equal(a.find((p) => p.id === 5)!.sob, 2);
  assert.ok(a.find((p) => p.id === 3)!.oculto);
  assert.equal(balanco(a).pistas, 3); // fechada também conta
  assert.equal(balanco(arrumar(base.map((p) => (p.id === 3 ? { ...p, ativo: false } : p)))).pistas, 1);
  const promovido = arrumar(base.map((p) => (p.id === 3 ? { ...p, e_linha: true } : p)));
  assert.equal(promovido.find((p) => p.id === 3)!.sob, 1);
  assert.equal(promovido.find((p) => p.id === 4)!.sob, 3);
  const repetida = arrumar([...base, no(9, { tipo: 'deducao', bases: [3, 4], criado_por: 'ia' })]);
  assert.ok(repetida.find((p) => p.id === 9)!.oculto);
  assert.equal(balanco(repetida).deducoes, 0);
  const minha = arrumar([...base, no(9, { tipo: 'deducao', estado: 'confirmado', bases: [4, 5], criado_por: 'voce' })]);
  assert.ok([3, 4, 5].every((id) => !minha.find((p) => p.id === id)!.oculto));
});

test('linha promovida aparece sempre, com o caminho até o assunto', () => {
  const no = (id: number, o: object) => ({ id, ativo: true, estado: 'sugerido', tipo: 'informacao', quem: null, quem_confirmado: false, apoios: [], bases: [], titulo: null, aberto: false, ...o });
  const a = arrumar([no(1, { tipo: 'linha', e_linha: true, titulo: 'Assunto' }), no(3, { linha: 1 }), no(4, { linha: 1, de_info: 3, e_linha: true }), no(5, { linha: 1, de_info: 4 })]);
  assert.deepEqual(a.filter((p) => !p.oculto).map((p) => p.id), [1, 3, 4]);
});

test('linha promovida é independente: o ramo dela abre sem abrir o de cima, e cada +N conta o seu', () => {
  const no = (id: number, o: object) => ({ id, ativo: true, estado: 'sugerido', tipo: 'informacao', quem: null, quem_confirmado: false, apoios: [], bases: [], titulo: null, aberto: false, ...o });
  const base = [no(1, { tipo: 'linha', e_linha: true, titulo: 'Assunto' }), no(2, { linha: 1 }), no(3, { linha: 1, e_linha: true, aberto: true }), no(4, { linha: 3, de_info: 3 })];
  const a = arrumar(base);
  assert.ok(!a.find((p) => p.id === 4)!.oculto);
  assert.equal(a.find((p) => p.id === 1)!.guardados, 1);
  assert.equal(arrumar(base.map((p) => (p.id === 3 ? { ...p, aberto: false } : p))).find((p) => p.id === 3)!.guardados, 1);
});
