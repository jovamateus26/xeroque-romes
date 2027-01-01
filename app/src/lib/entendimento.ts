/** Entender o pedido antes de buscar. Parte é código; a IA completa, e o que ela devolver é peneirado. */
import { PARADAS, palavrasDe, semAcento } from './peneira';
import { consultaValida, type Elemento } from './linhas';

export type Entendimento = {
  afirmacao: string; pergunta: string; quem: string[]; o_que: string; onde: string; quando: string;
  incerto: string[]; idiomas: string[]; elementos: Elemento[]; consultas: string[]; origem: 'ia' | 'codigo' | 'voce';
};

const VAZIOS = new Set(['', 'nao informado', 'nao informada', 'desconhecido', 'quem', 'o que', 'o_que', 'onde', 'quando', 'pergunta',
  'incerto', 'termos', 'consultas', 'n/a', 'nenhum', 'none', 'unknown', 'pessoas', 'organizacoes', 'coisas citadas']);

export function limpar(v: unknown, max = 160): string {
  const s = String(v ?? '').replace(/["“”«»]/g, '').replace(/\s+/g, ' ').replace(/^[\s\-–•:]+|[\s.,;:]+$/g, '');
  return VAZIOS.has(semAcento(s)) || s.length > max ? '' : s;
}

export function lista(v: unknown, n = 6, max = 160): string[] {
  const vistos = new Map<string, string>();
  for (const x of Array.isArray(v) ? v : typeof v === 'string' ? v.split('\n') : []) {
    const s = limpar(x, max);
    if (s && !vistos.has(semAcento(s))) vistos.set(semAcento(s), s);
  }
  return [...vistos.values()].slice(0, n);
}

/** Tira a moldura ("é verdade que…") para não investigar a pergunta em vez da afirmação. */
export const semMoldura = (s: string) => s.replace(/^\s*(é verdade que\s*:?\s*)+/i, '').trim();

/** Nomes próprios e siglas, na ordem em que aparecem. */
export function nomesProprios(texto: string): string[] {
  const achados = texto.match(/\p{Lu}[\p{L}\p{N}'’.-]*(?:\s+(?:(?:de|da|do|dos|of)\s+)?[\p{Lu}\p{N}][\p{L}\p{N}'’.-]*)*/gu) ?? [];
  return lista(achados.map((a) => {
    const partes = a.replace(/\.+$/, '').split(/\s+/);
    while (partes.length && PARADAS.has(semAcento(partes[0]))) partes.shift();
    const s = partes.join(' ');
    return s.length > 1 ? s : '';
  }), 6);
}

/** Uma busca curta montada só com código: a frase entre aspas, os nomes e as palavras de conteúdo. */
export function consultaDoCodigo(afirmacao: string) {
  const aspas = afirmacao.match(/["“]([^"“”]{6,80})["”]/)?.[1]?.split(',')[0];
  const nomes = nomesProprios(afirmacao);
  const jaTem = semAcento(`${aspas ?? ''} ${nomes.join(' ')}`);
  const resto = afirmacao.split(/[^\p{L}\p{N}-]+/u).filter((p) => p.length > 1 && !PARADAS.has(semAcento(p)) && !jaTem.includes(semAcento(p)));
  return [aspas ? `"${aspas}"` : '', ...[...nomes, ...resto].join(' ').split(/\s+/).slice(0, aspas ? 4 : 9)].join(' ').trim();
}

function elementosDe(afirmacao: string, ia: unknown): Elemento[] {
  const daIa = (Array.isArray(ia) ? ia : []).map((e: any) => {
    const nome = limpar(e?.nome, 60);
    return { nome, termos: lista([nome, ...(e?.termos ?? [])], 10, 60).filter((t) => !PARADAS.has(semAcento(t))) };
  }).filter((e) => e.nome && e.termos.length).slice(0, 3);
  if (daIa.length >= 2) return daIa;
  const aspas = [...afirmacao.matchAll(/["“]([^"“”]{4,80})["”]/g)].map((m) => m[1].split(',')[0]);
  const base = [...aspas, ...nomesProprios(afirmacao), ...palavrasDe(afirmacao).filter((p) => p.length > 4)];
  return [...daIa, ...lista(base, 3 - daIa.length, 60).map((t) => ({ nome: t, termos: [t] }))];
}

export function montar(alegacaoBruta: string, ia: any, doUsuario: { consultas: string[]; termos: string[] }): Entendimento {
  const alegacao = semMoldura(alegacaoBruta);
  const elementos = elementosDe(alegacao, ia?.elementos);
  if (doUsuario.termos.length) elementos.push({ nome: 'seus termos', termos: doUsuario.termos });
  const quem = lista(ia?.quem, 4, 80);
  const consultas = lista(ia?.consultas, 6, 160).filter((s) => consultaValida(s, elementos));
  const incerto = lista(ia?.incerto, 4);
  const pergunta = limpar(ia?.pergunta, 250);
  return {
    afirmacao: alegacao,
    pergunta: palavrasDe(pergunta).length >= 3 ? pergunta : `É verdade que: ${alegacao}`,
    quem: quem.length ? quem : nomesProprios(alegacao),
    o_que: limpar(ia?.o_que, 250) || alegacao,
    onde: limpar(ia?.onde), quando: limpar(ia?.quando),
    incerto: incerto.length ? incerto : ['se a afirmação é verdadeira', 'qual é a fonte original'],
    idiomas: lista(ia?.idiomas, 4, 40).length ? lista(ia?.idiomas, 4, 40) : ['português'],
    elementos,
    consultas: lista([...doUsuario.consultas, ...consultas, consultaDoCodigo(alegacao)], 6, 160),
    origem: ia ? 'ia' : 'codigo',
  };
}
