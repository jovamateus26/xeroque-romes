/** Figuras públicas na Wikidata e fotos no Wikimedia Commons. Nada de reconhecimento facial: só nome e contexto. */
// A Wikimedia pede um contato no agente e limita menos quem informa: defina WIKIMEDIA_CONTATO se quiser.
const AGENTE = { 'user-agent': `investigation-board/0.1 (personal research app${process.env.WIKIMEDIA_CONTATO ? `; ${process.env.WIKIMEDIA_CONTATO}` : ''})` };

async function json(base: string, params: Record<string, string>) {
  const r = await fetch(`${base}?${new URLSearchParams({ ...params, format: 'json' })}`, { headers: AGENTE, signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`Wikimedia respondeu HTTP ${r.status}`);
  return r.json() as Promise<any>;
}
const WIKIDATA = 'https://www.wikidata.org/w/api.php';

export type Candidato = {
  id: string; nome: string; descricao: string; nascimento?: string; morte?: string;
  arquivo?: string; ocupacoes: string[]; paises: string[]; site?: string; wikipedia?: string;
};

const valores = (e: any, p: string): any[] => (e.claims?.[p] ?? []).map((c: any) => c.mainsnak?.datavalue?.value).filter((v: any) => v !== undefined);
const texto = (o: any) => o?.pt?.value ?? o?.['pt-br']?.value ?? o?.en?.value ?? '';

export function lerEntidade(e: any): Candidato | null {
  const tipos = valores(e, 'P31').map((v) => v.id);
  if (tipos.includes('Q4167410')) return null; // página de desambiguação
  const wiki = e.sitelinks?.ptwiki ? ['pt', e.sitelinks.ptwiki.title] : e.sitelinks?.enwiki ? ['en', e.sitelinks.enwiki.title] : null;
  return {
    id: e.id, nome: texto(e.labels), descricao: texto(e.descriptions),
    nascimento: valores(e, 'P569')[0]?.time?.slice(1, 5), morte: valores(e, 'P570')[0]?.time?.slice(1, 5),
    arquivo: valores(e, 'P18')[0] ?? valores(e, 'P154')[0], // retrato; para empresa, o logotipo
    ocupacoes: valores(e, 'P106').map((v) => v.id).slice(0, 4), paises: valores(e, 'P27').map((v) => v.id).slice(0, 3),
    site: valores(e, 'P856')[0],
    wikipedia: wiki ? `https://${wiki[0]}.wikipedia.org/wiki/${encodeURIComponent(wiki[1].replace(/ /g, '_'))}` : undefined,
  };
}

const entidades = async (ids: string[], props: string) =>
  ids.length ? Object.values<any>((await json(WIKIDATA, { action: 'wbgetentities', ids: ids.join('|'), props, languages: 'pt|pt-br|en', sitefilter: 'ptwiki|enwiki' })).entities ?? {}) : [];

export async function candidatos(nome: string): Promise<Candidato[]> {
  const b = await json(WIKIDATA, { action: 'wbsearchentities', search: nome, language: 'pt', uselang: 'pt', limit: '6' });
  const ids = (b.search ?? []).map((x: any) => x.id);
  return (await entidades(ids, 'labels|descriptions|claims|sitelinks')).map(lerEntidade).filter(Boolean) as Candidato[];
}

/** Troca os códigos de ocupação e país pelos nomes. */
export async function nomear(c: Candidato): Promise<Candidato> {
  const nomes = new Map((await entidades([...c.ocupacoes, ...c.paises], 'labels')).map((e) => [e.id, texto(e.labels)]));
  const trocar = (l: string[]) => l.map((i) => nomes.get(i)).filter(Boolean) as string[];
  return { ...c, ocupacoes: trocar(c.ocupacoes), paises: trocar(c.paises) };
}

const semHtml = (s?: string) => (s ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);

export async function baixarFoto(arquivo: string) {
  const r = await json('https://commons.wikimedia.org/w/api.php', { action: 'query', titles: `File:${arquivo}`, prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '480' });
  const info = Object.values<any>(r.query?.pages ?? {})[0]?.imageinfo?.[0];
  const url = new URL(info?.thumburl ?? 'about:blank');
  if (url.protocol !== 'https:' || !['upload.wikimedia.org', 'thumb.wikimedia.org'].includes(url.hostname)) return null;
  const img = await fetch(url, { headers: AGENTE, redirect: 'error', signal: AbortSignal.timeout(30_000) });
  if (!img.ok) throw new Error(`Wikimedia respondeu HTTP ${img.status} na imagem`);
  const mime = (img.headers.get('content-type') ?? '').split(';')[0];
  const bytes = Buffer.from(await img.arrayBuffer());
  if (!/^image\/(png|jpeg|webp)$/.test(mime) || bytes.length > 5_000_000) return null;
  return { bytes, mime, autor: semHtml(info.extmetadata?.Artist?.value), licenca: semHtml(info.extmetadata?.LicenseShortName?.value), origem: String(info.descriptionurl ?? '') };
}
