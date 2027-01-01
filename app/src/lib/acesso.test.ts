import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cifrar, decifrar } from './segredo';
import { resumir, confere, senhaServe, lerCookie, cookie, novoToken, bloqueadoPor, contarErro, zerarErros } from './senha';

test('chave de API: cifra, abre, aceita a antiga e recusa adulterada', () => {
  process.env.SEGREDO_ARQUIVO = join(mkdtempSync(join(tmpdir(), 'seg-')), 'chave');
  const c = cifrar('exemplo-123');
  assert.ok(c.startsWith('v1:') && !c.includes('exemplo'));
  assert.equal(decifrar(c), 'exemplo-123');
  assert.equal(decifrar('sem-cifra'), 'sem-cifra');
  assert.throws(() => decifrar(c.slice(0, -4) + (c.endsWith('AAA=') ? 'BBB=' : 'AAA=')));
});

test('senha e sessão', async () => {
  const senha = novoToken();
  const r = await resumir(senha);
  assert.ok(!r.includes(senha));
  assert.equal(await confere(senha, r), true);
  assert.equal(await confere(senha + 'x', r), false);
  assert.equal(senhaServe('curta'), false);
  const t = novoToken();
  assert.equal(lerCookie(`a=1; ${cookie(t).split(';')[0]}`), t);
  for (let i = 0; i < 5; i++) contarErro();
  assert.ok(bloqueadoPor() > 0);
  zerarErros();
  assert.equal(bloqueadoPor(), 0);
});
