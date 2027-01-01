/** Checagem de um ponto, só com código, sobre os trechos que o sustentam. Sugere a nota do conteúdo; a da fonte é sempre sua. */
import { semAcento, semelhanca } from './peneira';
import { siteDe } from './linhas';

export const FONTE: Record<string, string> = { A: 'Inteiramente idônea', B: 'Normalmente idônea', C: 'Regularmente idônea', D: 'Normalmente inidônea', E: 'Inidônea', F: 'A idoneidade não pode ser avaliada' };
export const CONTEUDO: Record<number, string> = { 1: 'Confirmado por outras fontes', 2: 'Provavelmente verdadeiro', 3: 'Possivelmente verdadeiro', 4: 'Duvidoso', 5: 'Improvável', 6: 'A veracidade não pode ser avaliada' };
export const COMO_SABE: Record<string, string> = { viu: 'viu ou tem o original', confirmou: 'soube por outro e verificou', ouviu: 'repete o que outro disse', nao_se_sabe: 'não se sabe como', suspeita_falso: 'há suspeita de falso' };

export type Apoio = { url: string; texto: string; repete?: string | null; publicado_em?: string | null; autor?: string | null; como_sabe?: string | null };

const chave = (s: string) => semAcento(s).replace(/[^a-z0-9]/g, '');

/** Mesmo site, mesma origem citada ou texto quase igual contam como uma fonte só (reportagem circular). */
// shortcut: não vê cópia reescrita sem citar a origem; comparar publicações por data quando isso pesar.
export function fontesIndependentes(apoios: Apoio[]) {
  const grupos: { chaves: Set<string>; textos: string[] }[] = [];
  for (const a of apoios) {
    const chaves = [chave(siteDe(a.url).split('.')[0]), ...(a.repete ? [chave(a.repete)] : [])].filter(Boolean);
    const iguais = grupos.filter((g) => chaves.some((k) => g.chaves.has(k)) || g.textos.some((t) => semelhanca(t, a.texto) >= 0.8));
    const novo = { chaves: new Set([...chaves, ...iguais.flatMap((g) => [...g.chaves])]), textos: [a.texto, ...iguais.flatMap((g) => g.textos)] };
    for (const g of iguais) grupos.splice(grupos.indexOf(g), 1);
    grupos.push(novo);
  }
  return grupos.length;
}

export function checar(apoios: Apoio[], contradito: boolean) {
  const fontes = fontesIndependentes(apoios);
  const como = [...new Set(apoios.map((a) => a.como_sabe).filter(Boolean))] as string[];
  const datas = apoios.map((a) => String(a.publicado_em ?? '').slice(0, 10)).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort();
  const autores = [...new Set(apoios.map((a) => a.autor).filter(Boolean))] as string[];
  const alertas: string[] = [];
  if (apoios.length > 1 && fontes === 1) alertas.push('Várias páginas, uma origem só: conta como uma fonte.');
  if (datas.length > 1 && Date.parse(datas[datas.length - 1]) - Date.parse(datas[0]) > 180 * 864e5) alertas.push('Conteúdo antigo voltando a circular: confira a data.');
  if (apoios.length && !autores.length) alertas.push('Nenhuma página identifica o autor.');
  const sabe = como.includes('viu') || como.includes('confirmou');
  let sugestao: [number, string];
  if (como.includes('suspeita_falso')) sugestao = [4, 'o próprio material levanta suspeita'];
  else if (contradito) sugestao = [4, 'há contradição com outro ponto do caso'];
  else if (!como.length || como.every((c) => c === 'nao_se_sabe')) sugestao = [6, 'não dá para saber como a fonte soube'];
  else if (fontes > 1 && sabe) sugestao = [1, `${fontes} fontes independentes, com conhecimento direto ou verificado`];
  else if (sabe) sugestao = [2, 'uma fonte, com conhecimento direto ou verificado'];
  else sugestao = [3, fontes > 1 ? 'várias fontes, mas repetindo o que ouviram' : 'uma fonte, repetindo o que ouviu'];
  return { fontes, como, primeira: datas[0] ?? null, autores, alertas, sugestao };
}

type Notado = { id: number; tipo: string; bases: number[]; nota_fonte?: string | null; nota_conteudo?: number | null; linhaDe?: number | null; sob?: number | null; e_linha?: boolean };

/** Confirmado = A1, A2, B1 ou B2 (manual da UNODC). Assunto e dedução: só se tudo o que os sustenta for. `conta` são os pontos ligados. */
export function confirmado(id: number, todos: Notado[], conta: Set<number>, vistos = new Set<number>()): boolean {
  const p = todos.find((x) => x.id === id);
  if (!p || vistos.has(id)) return false;
  const apoio = p.tipo === 'deducao' ? p.bases : p.tipo === 'linha' ? todos.filter((x) => x.id !== id && conta.has(x.id)
    // o que é da linha, mais as linhas logo abaixo dela
    && (x.linhaDe === id || (x.e_linha && todos.find((y) => y.id === x.sob)?.linhaDe === id))).map((x) => x.id) : null;
  if (!apoio) return /^[AB]$/.test(p.nota_fonte ?? '') && (p.nota_conteudo === 1 || p.nota_conteudo === 2);
  const abaixo = new Set(vistos).add(id);
  return apoio.length > 0 && apoio.every((x) => confirmado(x, todos, conta, abaixo));
}
