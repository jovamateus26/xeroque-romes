import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lerPerfil } from './ficha';

test('perfil: arruma o nome, limita o tamanho e mexe só no que veio', () => {
  assert.deepEqual(lerPerfil({ nome: '  Jornalista   investigativo ' }), { nome: 'Jornalista investigativo' });
  assert.deepEqual(lerPerfil({ ativo: false }), { ativo: false });
  assert.ok('erro' in lerPerfil({ nome: ' ' }) && 'erro' in lerPerfil({ nome: 'a'.repeat(81) }) && 'erro' in lerPerfil({ aviso: 'a'.repeat(1001) }));
});
