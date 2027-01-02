/** Um GET que liga exatamente no IP conferido: o nome não é consultado de novo na hora de conectar. */
import { request as http } from 'node:http';
import { request as https } from 'node:https';
import { pipeline, Readable } from 'node:stream';
import { createUnzip, createBrotliDecompress } from 'node:zlib';

/** Como o fetch com redirect 'manual', mas `resolver` diz o IP (ou null para recusar) uma vez só. */
export async function pedirFixado(resolver: (host: string) => Promise<string | null>, url: string,
  o: { headers?: Record<string, string>; signal?: AbortSignal } = {}): Promise<Response> {
  const u = new URL(url);
  const ip = ['http:', 'https:'].includes(u.protocol) ? await resolver(u.hostname) : null;
  if (!ip) throw new Error('endereço não público ou não resolvido');
  const familia = ip.includes(':') ? 6 : 4;
  return new Promise((ok, erro) => {
    const req = (u.protocol === 'https:' ? https : http)(u, {
      agent: false, signal: o.signal, headers: { accept: '*/*', 'accept-encoding': 'gzip, deflate, br', ...o.headers },
      lookup: (_nome, opcoes, cb: any) => (opcoes.all ? cb(null, [{ address: ip, family: familia }]) : cb(null, ip, familia)),
    }, (r) => {
      try {
        const cabecalhos = new Headers();
        for (let i = 0; i < r.rawHeaders.length; i += 2) cabecalhos.append(r.rawHeaders[i], r.rawHeaders[i + 1]);
        const como = r.headers['content-encoding']?.trim().toLowerCase();
        const abrir = como === 'br' ? createBrotliDecompress() : como === 'gzip' || como === 'deflate' ? createUnzip() : null;
        const corpo = abrir ? pipeline(r, abrir, () => {}) : r;
        const vazio = [204, 205, 304].includes(r.statusCode!);
        if (vazio) r.resume();
        ok(new Response(vazio ? null : (Readable.toWeb(corpo) as ReadableStream), { status: r.statusCode, headers: cabecalhos }));
      } catch (e) { r.destroy(); erro(e); }
    });
    req.on('error', erro);
    req.end();
  });
}
