/** A peneira: tudo aqui é código, sem IA. Decide o que merece a atenção do modelo. */

export function semAcento(s: string) {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/** Tolera só diferenças tipográficas: aspas, travessões e espaços. */
export function normalizar(s: string) {
  return s.normalize('NFKC').replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[—–]/g, '-')
    .replace(/\s+/g, ' ').trim();
}

export function conferir(citacao: string, texto: string): 'literal' | 'literal_apos_tipografia' | 'nao_confere' {
  if (texto.includes(citacao)) return 'literal';
  return normalizar(texto).includes(normalizar(citacao)) ? 'literal_apos_tipografia' : 'nao_confere';
}

// Só palavras de ligação e de "moldura" do pedido ("vi que", "um post diz"), em nenhum assunto específico.
export const PARADAS = new Set(('a o as os um uma uns umas de da do das dos e ou que em no na nos nas para pra por com como sem sobre entre ate ' +
  'ser ter estar fazer vai vao foi era sao esta este essa esse isso isto aquilo ele ela eles elas seu sua mais menos muito nao sim se ao aos ' +
  'todo toda cada qual quem quando onde porque ja tambem so ainda apos antes depois ' +
  'noticia post video mensagem boato vi li ouvi dizem diz disse dito afirma afirmou afirmando teria verdade falso ' +
  'the of and or to in on for with from that this these those is are was were be been will would should can could not has have had ' +
  'said says claim claims').split(' '));

export type Criterios = { expressoes: string[]; palavras: string[] };

export function palavrasDe(texto: string) {
  return [...new Set(semAcento(texto).split(/[^a-z0-9]+/).filter((p) => p.length > 2 && !PARADAS.has(p)))];
}

export function criterios(alegacao: string, termos: string[]): Criterios {
  const aspas = [...alegacao.matchAll(/["“”]([^"“”]{6,80})["“”]/g)].map((m) => m[1]);
  const expressoes = [...new Set([...termos, ...aspas].map((t) => semAcento(t.trim())).filter((t) => t.length > 1 && !PARADAS.has(t)))];
  return { expressoes, palavras: palavrasDe(alegacao) };
}

/** Palavra ou expressão inteira: "ia" não pode casar dentro de "teria". */
export function contem(textoSemAcento: string, expressao: string) {
  const e = expressao.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![a-z0-9])${e}(?![a-z0-9])`).test(textoSemAcento);
}

const VERBOS = 'disse|afirmou|escreveu|declarou|defendeu|argumentou|publicou|contou|explicou|said|says|wrote|argued|argues|posted|stated|claimed|told|tweeted|added|explained';
const temVerbo = new RegExp(`\\b(${VERBOS})\\b`, 'i');
const temAspas = /["“«][^"“”«»]{15,}["”»]/;

export function pontuar(paragrafo: string, c: Criterios): { pontos: number; motivos: string[] } {
  const t = semAcento(paragrafo);
  const exp = c.expressoes.filter((e) => contem(t, e));
  const pal = c.palavras.filter((p) => contem(t, p));
  if (!exp.length && pal.length < Math.min(3, Math.max(1, c.palavras.length))) return { pontos: 0, motivos: [] };
  const motivos: string[] = [];
  let pontos = exp.length * 5 + Math.min(pal.length, 4);
  if (exp.length) motivos.push(`expressão: ${exp.slice(0, 3).join(', ')}`);
  if (pal.length) motivos.push(`palavras: ${pal.slice(0, 4).join(', ')}`);
  if (temAspas.test(paragrafo)) { pontos += 3; motivos.push('tem citação entre aspas'); }
  if (temVerbo.test(paragrafo)) { pontos += 2; motivos.push('tem verbo de fala'); }
  return { pontos, motivos };
}

/** Parágrafos (os curtos são juntados), com a posição no texto da captura. */
export function paragrafos(texto: string, max = 1400): { inicio: number; texto: string }[] {
  const saida: { inicio: number; texto: string }[] = [];
  let ini = -1, fim = 0;
  const fechar = () => { if (ini >= 0) saida.push({ inicio: ini, texto: texto.slice(ini, fim) }); ini = -1; };
  let pos = 0;
  for (const linha of texto.split('\n')) {
    const a = pos; pos += linha.length + 1;
    if (!linha.trim()) continue;
    if (ini >= 0 && a + linha.length - ini > max) fechar();
    for (let k = 0; k < linha.length; k += max) {
      if (ini < 0) ini = a + k;
      fim = a + Math.min(linha.length, k + max);
      if (fim - ini >= 220) fechar();
    }
  }
  fechar();
  return saida;
}

const NOME = "\\p{Lu}[\\p{L}'’-]+(?:\\s+(?:(?:de|da|do|dos|van|von)\\s+)?\\p{Lu}[\\p{L}'’-]+){0,3}";
const NAO_NOME = new Set(('He She They It We I The A An This That In On But And As His Her Their When While After Before ' +
  'Ele Ela Eles Elas O A Os As Um Uma Em No Na Mas E Segundo Para Já Quando Depois Antes Isso Esse Essa Este Esta').split(' '));

function nomeValido(n?: string) {
  if (!n) return undefined;
  const partes = n.split(/\s+/);
  while (partes.length && NAO_NOME.has(partes[0])) partes.shift();
  return partes.length ? partes.join(' ') : undefined;
}

export type Citacao = { citacao: string; inicio: number; quem: string | null; como: string };

/** Recorta falas entre aspas e procura, ao lado delas, quem falou. É palpite: fica "não confirmado". */
export function citacoes(paragrafo: string): Citacao[] {
  const saida: Citacao[] = [];
  for (const m of paragrafo.matchAll(/“([^“”]{15,600})”|«([^«»]{15,600})»|"([^"\n]{15,600})"/g)) {
    const citacao = (m[1] ?? m[2] ?? m[3]).trim();
    if ((citacao.match(/\p{L}+/gu)?.length ?? 0) < 5) continue; // títulos de filme e rótulos não são falas
    const antes = paragrafo.slice(Math.max(0, m.index - 160), m.index);
    const depois = paragrafo.slice(m.index + m[0].length, m.index + m[0].length + 100);
    const tentativas: [string, RegExp, string][] = [
      [depois, new RegExp(`^\\s*[,.]?\\s*(?:${VERBOS})\\s+(${NOME})`, 'u'), 'nome logo depois do verbo que segue a fala'],
      [depois, new RegExp(`^\\s*[,.]?\\s*(${NOME})\\s+(?:${VERBOS})\\b`, 'u'), 'nome e verbo logo depois da fala'],
      [antes, new RegExp(`(${NOME})(?:,[^,.]{0,60},)?\\s+(?:${VERBOS})\\b[^.!?“"]{0,70}$`, 'u'), 'nome e verbo logo antes da fala'],
      [antes, new RegExp(`(?:[Ss]egundo|[Aa]ccording to|[Pp]ara)\\s+(${NOME})[^.!?“"]{0,70}$`, 'u'), '"segundo/according to" antes da fala'],
    ];
    let quem: string | null = null, como = 'não há nome ligado à fala neste parágrafo';
    for (const [onde, re, motivo] of tentativas) {
      const n = nomeValido(onde.match(re)?.[1]);
      if (n) { quem = n; como = motivo; break; }
    }
    saida.push({ citacao, inicio: m.index + m[0].indexOf(citacao), quem, como });
  }
  return saida;
}

/** Um primeiro nome vira nome completo só quando a página traz um único sobrenome para esse nome. */
export function nomeCompleto(nome: string, texto: string) {
  if (/\s/.test(nome)) return nome;
  const esc = nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const achados = new Set([...texto.matchAll(new RegExp(`(?<![\\p{L}])${esc}[ \\t]+(\\p{Lu}[\\p{Ll}'’-]{2,})`, 'gu'))].map((m) => m[1]));
  return achados.size === 1 ? `${nome} ${[...achados][0]}` : nome;
}

function trigramas(s: string) {
  const t = semAcento(normalizar(s)).replace(/[^a-z0-9 ]/g, '');
  const c = new Set<string>();
  for (let i = 0; i + 3 <= t.length; i++) c.add(t.slice(i, i + 3));
  return { t, c };
}
/** 1 = uma fala contém a outra; senão, semelhança de trigramas. */
export function semelhanca(a: string, b: string) {
  const x = trigramas(a), y = trigramas(b);
  if (!x.c.size || !y.c.size) return 0;
  const [curta, longa] = x.t.length < y.t.length ? [x.t, y.t] : [y.t, x.t];
  if (curta.length >= 20 && longa.includes(curta)) return 1;
  let comum = 0;
  for (const g of x.c) if (y.c.has(g)) comum++;
  return comum / (x.c.size + y.c.size - comum);
}
