import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import type { Page } from 'playwright-core';
import { abrirFiltro } from './filtro';
import { pedirFixado } from './fixado';

const AGENTE = 'XeroqueRomes/0.1 (pesquisa pessoal)';
const MAX_BYTES = 5_000_000;

// Endereços internos nunca são capturados (um link malicioso não pode alcançar a rede local).
const internos = new BlockList();
for (const [r, m] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const)
  internos.addSubnet(r, m, 'ipv4');
for (const [r, m] of [['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96]] as const)
  internos.addSubnet(r, m, 'ipv6');

/** O IP a que ligar, só se todos os endereços do nome forem públicos. */
async function ipPublico(nome: string) {
  try {
    const host = nome.replace(/^\[|\]$/g, '');
    const ips = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    if (!ips.length || !ips.every((i) => !internos.check(i.address, isIP(i.address) === 6 ? 'ipv6' : 'ipv4'))) return null;
    return (ips.find((i) => isIP(i.address) === 4) ?? ips[0]).address;
  } catch { return null; }
}

export async function enderecoPublico(url: string) {
  const u = URL.parse(url);
  return !!u && ['http:', 'https:'].includes(u.protocol) && !!(await ipPublico(u.hostname));
}

let filtro: ReturnType<typeof abrirFiltro> | undefined;

const robos = new Map<string, { permite: boolean; caminho: string }[]>();
async function robotsPermite(url: string) {
  const u = new URL(url);
  let regras = robos.get(u.origin);
  if (!regras) {
    regras = [];
    try {
      // Segue os redirecionamentos um a um: o site não pode mandar o pedido para a rede local.
      let endereco = `${u.origin}/robots.txt`, r: Response;
      for (let salto = 0; ; salto++) {
        if (salto > 4 || !(await enderecoPublico(endereco))) throw new Error('robots.txt inacessível');
        r = await pedirFixado(ipPublico, endereco, { headers: { 'user-agent': AGENTE }, signal: AbortSignal.timeout(15_000) });
        const para = r.status >= 300 && r.status < 400 && r.headers.get('location');
        if (!para) break;
        endereco = new URL(para, endereco).href;
      }
      if (r.status === 401 || r.status === 403) regras.push({ permite: false, caminho: '/' });
      else if (r.ok) {
        let vale = false, emAgentes = false;
        for (const bruta of (await r.text()).slice(0, 200_000).split('\n')) {
          const [campo, ...resto] = bruta.split('#')[0].split(':');
          const valor = resto.join(':').trim(), c = campo.trim().toLowerCase();
          if (c === 'user-agent') { vale = (emAgentes && vale) || valor === '*' || valor.toLowerCase().includes('xeroque'); emAgentes = true; continue; }
          emAgentes = false;
          if (vale && valor && (c === 'allow' || c === 'disallow')) regras.push({ permite: c === 'allow', caminho: valor });
        }
      }
    } catch { /* sem robots.txt acessível: segue */ }
    robos.set(u.origin, regras);
  }
  const alvo = u.pathname + u.search;
  const casa = (p: string) => new RegExp('^' + p.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')).test(alvo);
  const melhor = regras.filter((r) => casa(r.caminho)).sort((a, b) => b.caminho.length - a.caminho.length || Number(b.permite) - Number(a.permite))[0];
  return melhor?.permite ?? true;
}

async function verificar(url: string) {
  if (!(await enderecoPublico(url))) throw new Error('endereço não público ou não resolvido');
  if (!(await robotsPermite(url))) throw new Error('o site não permite leitura automática (robots.txt)');
}

async function lerCorpo(r: Response) {
  const partes: Uint8Array[] = [];
  let total = 0;
  for await (const p of r.body as any as AsyncIterable<Uint8Array>) {
    total += p.length;
    if (total > MAX_BYTES) throw new Error('arquivo grande demais (mais de 5 MB)');
    partes.push(p);
  }
  return Buffer.concat(partes);
}

export async function textoDePdf(bytes: Buffer) {
  const { extractText, getDocumentProxy } = await import('unpdf');
  const { text } = await extractText(await getDocumentProxy(new Uint8Array(bytes)), { mergePages: false });
  return text.join('\n\n');
}

export function extrair(html: string) {
  const { document } = parseHTML(html);
  const meta = (n: string) => document.querySelector(`meta[property="${n}"], meta[name="${n}"]`)?.getAttribute('content') || undefined;
  const publicado = meta('article:published_time') || meta('datePublished') || meta('date');
  const autorMeta = meta('author') || meta('article:author');
  const titulo = meta('og:title') || document.querySelector('title')?.textContent?.trim();
  const artigo = new Readability(document as any).parse();
  const blocos = 'p,li,h1,h2,h3,h4,blockquote,pre,td,figcaption';
  const corpo = parseHTML(`<html><body>${artigo?.content ?? ''}</body></html>`).document;
  const texto = [...corpo.querySelectorAll(blocos)]
    .filter((e: any) => !e.querySelector(blocos))
    .map((e: any) => e.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
    || (artigo?.textContent ?? '').trim();
  return { texto, titulo: artigo?.title || titulo, autor: artigo?.byline || autorMeta, publicado: artigo?.publishedTime || publicado };
}

/** Um navegador por vez em cada fila: ler (páginas que montam o texto com JavaScript) não espera os prints. */
const vez: Record<'ler' | 'print', Promise<unknown>> = { ler: Promise.resolve(), print: Promise.resolve() };
function noNavegador<T>(fila: 'ler' | 'print', url: string, semBaixar: string[], usar: (pagina: Page) => Promise<T>): Promise<T> {
  const rodar = async () => {
    const { chromium } = await import('playwright-core');
    // Redirecionamentos não passam pela rota do navegador: quem barra a rede local é o filtro, por onde tudo sai.
    const nav = await chromium.launch({ executablePath: process.env.CHROMIUM,
      proxy: { server: (await (filtro ??= abrirFiltro(ipPublico))).url, bypass: '<-loopback>' },
      args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp'] });
    try {
      const pagina = await (await nav.newContext({ userAgent: AGENTE, serviceWorkers: 'block' })).newPage();
      await pagina.route('**/*', async (rota) => {
        const req = rota.request();
        if (semBaixar.includes(req.resourceType()) || !(await enderecoPublico(req.url()))) return rota.abort();
        return rota.continue();
      });
      await pagina.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await pagina.waitForTimeout(2500);
      if (!(await enderecoPublico(pagina.url()))) throw new Error('redirecionou para endereço não público');
      return await usar(pagina);
    } finally { await nav.close(); }
  };
  const p = vez[fila].then(rodar, rodar);
  vez[fila] = p.catch(() => {});
  return p;
}

const renderizar = (url: string) => noNavegador('ler', url, ['image', 'media', 'font'], (p) => p.content());

/** Imagem da página como ela aparece, até 6000 px de altura. É uma visita própria, depois da leitura. */
export async function fotografar(url: string): Promise<Buffer> {
  await verificar(url);
  return noNavegador('print', url, ['media'], async (p) => {
    const altura = await p.evaluate(() => document.documentElement.scrollHeight);
    return p.screenshot({ timeout: 60_000, type: 'jpeg', quality: 60, fullPage: true, clip: { x: 0, y: 0, width: 1280, height: Math.min(Math.max(altura, 720), 6000) } });
  });
}

export type Pagina = { urlFinal: string; original: Buffer; texto: string; titulo?: string; autor?: string; publicado?: string; ferramenta: string };

/** Baixa e extrai. Sem contornar login, paywall ou CAPTCHA: se não vier, registra e segue. */
export async function capturar(url: string, sinal?: AbortSignal): Promise<Pagina> {
  for (let salto = 0; salto < 6; salto++) {
    await verificar(url);
    const r = await pedirFixado(ipPublico, url, {
      headers: { 'user-agent': AGENTE, 'accept-language': 'pt-BR,pt,en' },
      signal: AbortSignal.any([AbortSignal.timeout(30_000), ...(sinal ? [sinal] : [])]),
    });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { url = new URL(r.headers.get('location')!, url).href; continue; }
    if (!r.ok) throw new Error(`o site respondeu HTTP ${r.status}`);
    const tipo = r.headers.get('content-type') ?? '';
    const bytes = await lerCorpo(r);
    if (tipo.includes('pdf')) return { urlFinal: url, original: bytes, texto: await textoDePdf(bytes), ferramenta: 'fetch+unpdf' };
    if (tipo.startsWith('text/plain')) return { urlFinal: url, original: bytes, texto: bytes.toString('utf8'), ferramenta: 'fetch' };
    if (!tipo.includes('html')) throw new Error(`tipo não suportado: ${tipo.split(';')[0]}`);
    const codificacao = /charset=([\w-]+)/i.exec(tipo)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.toString('latin1', 0, 3000))?.[1] ?? 'utf-8';
    let html: string;
    try { html = new TextDecoder(codificacao).decode(bytes); } catch { html = bytes.toString('utf8'); }
    let dados = extrair(html), ferramenta = 'fetch+readability';
    if (dados.texto.length < 500) {
      const outro = await renderizar(url).catch(() => null);
      if (outro) {
        const e = extrair(outro);
        if (e.texto.length > dados.texto.length) { dados = e; html = outro; ferramenta = 'chromium+readability'; }
      }
    }
    if (dados.texto.length < 200) throw new Error('não consegui extrair texto (pode exigir login ou bloquear robôs)');
    return { urlFinal: url, original: Buffer.from(html), ...dados, ferramenta };
  }
  throw new Error('redirecionamentos demais');
}

export type Achado = { url: string; titulo: string; trecho: string; data: string | null; categoria: string };
export async function buscar(consulta: string, categoria = 'general', sinal?: AbortSignal): Promise<{ achados: Achado[]; mudos: string }> {
  const base = process.env.SEARXNG_URL || 'http://searxng:8080';
  const r = await fetch(`${base}/search?${new URLSearchParams({ q: consulta, format: 'json', categories: categoria })}`,
    { signal: AbortSignal.any([AbortSignal.timeout(60_000), ...(sinal ? [sinal] : [])]) });
  if (!r.ok) throw new Error(`SearXNG HTTP ${r.status}`);
  const j = await r.json();
  return {
    achados: (j.results ?? []).slice(0, 12).map((a: any) => ({ url: a.url, titulo: a.title ?? '', trecho: String(a.content ?? '').slice(0, 500),
      data: typeof a.publishedDate === 'string' ? a.publishedDate.slice(0, 10) : null, categoria })),
    mudos: (j.unresponsive_engines ?? []).map((e: any) => e.join(': ')).join('; '),
  };
}

/** A imagem de capa que a própria página declara. */
export function imagemDeCapa(html: string, base: string) {
  const { document } = parseHTML(html);
  const meta = (n: string) => document.querySelector(`meta[property="${n}"], meta[name="${n}"]`)?.getAttribute('content') || undefined;
  const src = meta('og:image') || meta('twitter:image');
  try { return src ? { url: new URL(src, base).href, legenda: meta('og:image:alt'), site: meta('og:site_name') } : null; } catch { return null; }
}

/** Baixa uma imagem com os mesmos cuidados das páginas: só endereço público, robots.txt e 5 MB. */
export async function baixarImagem(url: string) {
  for (let salto = 0; salto < 4; salto++) {
    await verificar(url);
    const r = await pedirFixado(ipPublico, url, { headers: { 'user-agent': AGENTE }, signal: AbortSignal.timeout(30_000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { url = new URL(r.headers.get('location')!, url).href; continue; }
    const mime = (r.headers.get('content-type') ?? '').split(';')[0];
    if (!r.ok || !/^image\/(png|jpeg|webp)$/.test(mime)) return null;
    return { bytes: await lerCorpo(r), mime };
  }
  return null;
}
