import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { pedirFixado } from './fixado';

test('liga no IP conferido, sem consultar o nome de novo', async () => {
  let host = '';
  const alvo = createServer((q, r) => { host = q.headers.host!; r.writeHead(200, { 'content-encoding': 'GZip' }).end(gzipSync('olá')); }).listen(0, '127.0.0.1');
  await new Promise((ok) => alvo.on('listening', ok));
  const porta = (alvo.address() as AddressInfo).port;
  let consultas = 0;
  // "publico.teste" não existe em DNS nenhum: só chega se o IP dado for o usado.
  const r = await pedirFixado(async () => { consultas++; return '127.0.0.1'; }, `http://publico.teste:${porta}/`);
  assert.equal(await r.text(), 'olá');
  assert.equal(host, `publico.teste:${porta}`);
  assert.equal(consultas, 1);
  await assert.rejects(() => pedirFixado(async () => null, `http://127.0.0.1:${porta}/`), /não público/);
  alvo.close();
});
