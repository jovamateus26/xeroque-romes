/** Proxy interno por onde o navegador sai: cada conexão, inclusive redirecionamento, é conferida antes de abrir. */
import { createServer, request } from 'node:http';
import { connect, type AddressInfo } from 'node:net';

/** `resolver` diz a que IP ligar, ou null para recusar. Liga no IP conferido, para o nome não mudar no meio do caminho. */
export function abrirFiltro(resolver: (host: string) => Promise<string | null>): Promise<{ url: string; fechar: () => void }> {
  const servidor = createServer(async (req, res) => {
    const u = URL.parse(req.url ?? '');
    const ip = u?.protocol === 'http:' ? await resolver(u.hostname) : null;
    if (!u || !ip) return void res.writeHead(403).end();
    const saida = request({ host: ip, port: u.port || 80, method: req.method, path: u.pathname + u.search, headers: req.headers },
      (r) => { res.writeHead(r.statusCode!, r.headers); r.pipe(res); });
    saida.on('error', () => res.destroy());
    req.pipe(saida);
  });
  // HTTPS e WebSocket chegam como CONNECT.
  servidor.on('connect', async (req, cliente, inicio) => {
    cliente.on('error', () => {});
    const u = URL.parse(`http://${req.url}`);
    const ip = u ? await resolver(u.hostname) : null;
    if (!u || !ip) return void cliente.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    const saida = connect(Number(u.port || 80), ip, () => {
      cliente.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      saida.write(inicio);
      saida.pipe(cliente).pipe(saida);
    });
    saida.on('error', () => cliente.destroy());
    cliente.on('close', () => saida.destroy());
  });
  servidor.unref();
  return new Promise((ok) => servidor.listen(0, '127.0.0.1', () =>
    ok({ url: `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`, fechar: () => servidor.close() })));
}
