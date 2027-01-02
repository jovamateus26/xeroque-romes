import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { abrirFiltro } from './filtro';

test('o filtro só conecta onde o resolvedor deixa', async () => {
  let visitas = 0;
  const alvo = createServer((_, res) => { visitas++; res.end('oi'); }).listen(0, '127.0.0.1');
  await new Promise((ok) => alvo.on('listening', ok));
  const porta = (alvo.address() as AddressInfo).port;
  const filtro = await abrirFiltro(async (h) => (h === 'publico.teste' ? '127.0.0.1' : null));
  const pedir = (method: string, path: string) => new Promise<number>((ok, erro) => {
    const r = request(filtro.url, { method, path }, (res) => { res.resume(); ok(res.statusCode!); });
    r.on('connect', (res, s) => { s.destroy(); ok(res.statusCode!); }).on('error', erro).end();
  });
  assert.equal(await pedir('GET', `http://publico.teste:${porta}/`), 200);
  assert.equal(await pedir('GET', `http://127.0.0.1:${porta}/`), 403);
  assert.equal(await pedir('CONNECT', `127.0.0.1:${porta}`), 403);
  assert.equal(await pedir('CONNECT', `publico.teste:${porta}`), 200);
  assert.equal(visitas, 1);
  filtro.fechar();
  alvo.closeAllConnections();
  alvo.close();
});
