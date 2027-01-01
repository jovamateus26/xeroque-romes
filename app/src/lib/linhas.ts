/** Lógica pura das linhas: serve ao servidor e à tela (o balanço muda na hora, sem IA). */
import { contem, semAcento } from './peneira';

export type Elemento = { nome: string; termos: string[] };

/** Quantos elementos centrais do pedido aparecem no texto. */
export function contarElementos(texto: string, elementos: Elemento[]) {
  const t = semAcento(texto);
  return elementos.filter((e) => e.termos.some((x) => contem(t, semAcento(x)))).length;
}

/** Uma busca nova não pode perder o centro da frase. */
export function consultaValida(consulta: string, elementos: Elemento[]) {
  const n = consulta.trim().split(/\s+/).length;
  return n >= 2 && n <= 16 && contarElementos(consulta, elementos) >= Math.min(2, elementos.length);
}

export function chaveUrl(url: string) {
  try {
    const u = new URL(url);
    for (const p of [...u.searchParams.keys()]) if (/^(utm_|ac$|fbclid|gclid|ref$|amp$|output$)/i.test(p)) u.searchParams.delete(p);
    u.searchParams.sort();
    const q = u.searchParams.toString();
    return `${u.hostname.replace(/^(www|m|amp)\./, '')}${u.pathname.replace(/\/(amp)?$/, '')}${q ? `?${q}` : ''}`.toLowerCase();
  } catch { return url.toLowerCase(); }
}
export const siteDe = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return 'material seu'; } };

export type Apoio = { url: string; repete: string | null; origem: string };
export type PontoB = {
  id: number; ativo: boolean; estado: string; tipo: string; quem: string | null; quem_confirmado: boolean; apoios: Apoio[];
  /** Só nas deduções: os pontos ligados a ela e qual das leituras está escolhida. */
  bases: number[]; leitura?: number;
  /** Algo acima dele no mesmo ramo está desligado. */
  cortado?: boolean;
  /** Sugestão antiga que só junta pontos do mesmo assunto: fica escondida e não conta. */
  repete?: boolean;
  /** Tudo o que nasceu dele, em qualquer nível. */
  membros?: number[];
};

export type ParaArrumar = PontoB & {
  /** O pai é um só: de_info (o ponto de onde nasceu) ou, para quem nasceu do caso, o assunto (linha). */
  linha?: number | null; de_info?: number | null;
  /** É linha: assunto criado pela IA (tipo 'linha') ou informação promovida por você (só muda o papel). */
  e_linha?: boolean;
  /** Mostra o que nasceu dele. */
  aberto?: boolean;
  criado_por?: string;
};

export const A_CLASSIFICAR = 'A classificar';

/** Monta a árvore (assunto → ponto → o que nasceu dele) e diz o que aparece no quadro. Cada ponto tem um pai só. */
export function arrumar<T extends ParaArrumar & { titulo?: string | null }>(pontos: T[]) {
  const porId = new Map(pontos.map((p) => [p.id, p]));
  const vivo = (id: number | null | undefined) => { const p = id == null ? undefined : porId.get(id); return p && p.estado !== 'descartado' && p.tipo !== 'deducao' ? p : undefined; };
  const sobra = pontos.find((p) => p.tipo === 'linha' && p.titulo === A_CLASSIFICAR);
  // `linha` é a linha mais próxima acima: assunto da IA ou informação promovida.
  const assunto = (id: number | null | undefined) => (vivo(id)?.e_linha ? vivo(id) : sobra);
  const pai = new Map<number, number>();
  for (const p of pontos) {
    if (p.tipo === 'deducao' || p.tipo === 'linha') continue;
    const acima = vivo(p.de_info) ?? assunto(p.linha);
    if (acima && acima.id !== p.id) pai.set(p.id, acima.id);
  }
  // Uma volta não pode deixar ninguém sem pai.
  for (const [id] of pai) {
    const vistos = new Set([id]);
    for (let x = pai.get(id); x !== undefined; x = pai.get(x)) {
      if (vistos.has(x)) { const l = assunto(porId.get(id)!.linha)?.id; if (l !== undefined) pai.set(id, l); else pai.delete(id); break; }
      vistos.add(x);
    }
  }
  const acima = (id: number) => { const l: T[] = []; for (let x = pai.get(id), i = 0; x !== undefined && i <= pontos.length; x = pai.get(x), i++) l.push(porId.get(x)!); return l; };
  const raiz = (id: number) => acima(id).at(-1)?.id ?? id;
  const repete = new Set(pontos.filter((d) => d.tipo === 'deducao' && d.estado === 'sugerido' && d.criado_por === 'ia'
    && d.bases.every((b) => porId.get(b)?.tipo !== 'deducao') && new Set(d.bases.map(raiz)).size === 1).map((d) => d.id));
  // O que sustenta uma dedução à vista aparece, junto com o caminho até o assunto.
  const forcados = new Set<number>();
  for (const d of pontos) if (d.tipo === 'deducao' && d.estado !== 'descartado' && !repete.has(d.id))
    for (const b of d.bases) if (porId.get(b)?.tipo !== 'deducao') for (const x of [b, ...acima(b).map((a) => a.id)]) forcados.add(x);
  // Linha nunca se esconde, nem o caminho dela até o assunto.
  for (const p of pontos) if (p.e_linha && p.tipo !== 'linha' && p.estado !== 'descartado') for (const x of [p.id, ...acima(p.id).map((a) => a.id)]) forcados.add(x);
  // Para aparecer, basta abrir o caminho até a linha mais próxima: a linha é independente do que há acima dela.
  const aVista = (p: T) => {
    if (p.tipo === 'deducao' || forcados.has(p.id)) return true;
    for (const a of acima(p.id)) { if (!a.aberto) return false; if (a.e_linha) break; }
    return true;
  };
  const todos = pontos.map((p) => {
    const cadeia = acima(p.id);
    const meus = p.tipo === 'deducao' ? [] : pontos.filter((f) => f.estado !== 'descartado' && acima(f.id).some((a) => a.id === p.id)).map((f) => f.id);
    const oculto = p.estado !== 'descartado' && (repete.has(p.id) || !aVista(p)
      || (p.tipo === 'linha' && !meus.length && !forcados.has(p.id))); // assunto vazio não aparece
    return {
      ...p, membros: meus, oculto, repete: repete.has(p.id), cortado: cadeia.some((a) => !a.ativo),
      /** A linha mais próxima acima (ou ele mesmo, se for uma). */
      linhaDe: p.e_linha ? p.id : cadeia.find((a) => a.e_linha)?.id ?? null,
      /** O único fio: para o pai. */
      sob: pai.get(p.id) ?? null,
    };
  });
  // O +N de um ponto conta só o que abrir aquele ramo mostra: o que está em outra linha abre nela.
  const de = new Map(todos.map((p) => [p.id, p]));
  return todos.map((p) => ({ ...p,
    guardados: p.membros.filter((m) => de.get(m)!.oculto && de.get(m)!.linhaDe === p.linhaDe).length,
    abriveis: p.membros.filter((m) => !de.get(m)!.e_linha && de.get(m)!.linhaDe === p.linhaDe).length }));
}

/** Fontes independentes: quem só repete outro veículo conta como o veículo repetido. Material seu não conta. */
export function origens(apoios: Apoio[]) {
  return [...new Set(apoios.filter((a) => a.origem !== 'material').map((a) => {
    const r = semAcento(a.repete ?? '').replace(/[^a-z0-9]/g, '');
    const s = siteDe(a.url);
    return r && r.length > 2 ? r : s.split('.')[0].replace(/[^a-z0-9]/g, '');
  }))];
}

/** Pontos que contam: ligados, não descartados; dedução só conta se todas as bases dela contam. */
export function usados<T extends PontoB>(pontos: T[]) {
  const porId = new Map(pontos.map((p) => [p.id, p]));
  const vale = (p: T | undefined, vistos: number[]): boolean => !!p && p.ativo && !p.cortado && p.estado !== 'descartado' && !p.repete && !vistos.includes(p.id)
    && (p.tipo !== 'deducao' || (p.bases.length > 1 && p.bases.every((b) => vale(porId.get(b), [...vistos, p.id]))))
    && (p.tipo !== 'linha' || (p.membros ?? []).some((m) => vale(porId.get(m), [...vistos, p.id])));
  return pontos.filter((p) => vale(p, []));
}

export function balanco(pontos: PontoB[]) {
  const ativos = usados(pontos).filter((p) => p.tipo !== 'linha').sort((a, b) => a.id - b.id);
  const pistas = ativos.filter((p) => p.tipo !== 'deducao');
  const apoios = pistas.flatMap((p) => p.apoios);
  const independentes = origens(apoios).length, sites = new Set(apoios.filter((a) => a.origem !== 'material').map((a) => siteDe(a.url))).size;
  const avisos: string[] = [];
  if (pistas.length && independentes === 0) avisos.push('nenhuma fonte além do que você forneceu');
  else if (pistas.length && independentes === 1) avisos.push(sites > 1 ? `${sites} sites, mas todos repetem a mesma origem` : 'apoio de um site só');
  const falas = pistas.filter((p) => p.tipo === 'fala' && !p.quem_confirmado).length;
  if (falas) avisos.push(`${falas} fala(s) com autor ainda não confirmado`);
  // A chave muda se muda um ponto ativo, as bases de uma dedução ou a leitura escolhida.
  const chave = ativos.map((p) => (p.tipo === 'deducao' ? `${p.id}.${p.leitura ?? 0}(${[...p.bases].sort((a, b) => a - b).join('+')})` : p.id)).join(',');
  return { pistas: pistas.length, deducoes: ativos.length - pistas.length, sites, independentes, avisos, ativos: ativos.map((p) => p.id), chave };
}
