/** Pessoas e organizações do caso: nomes tirados dos pontos e do entendimento. Não entram na conclusão. */
export const chaveNome = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

const TITULOS = /^((o|a)\s+)?((ex-)?(delegad[oa]|tenente|sargento|capit[ãa]o?|coronel|major|cabo|soldado|investigador[a]?|promotor[a]?|ju[ií]z[a]?|perit[oa]|advogad[oa]|dr[a]?\.?|deputad[oa]|senador[a]?|vereador[a]?|prefeit[oa]|governador[a]?|presidente|ministr[oa]|professor[a]?)\s+)+/i;
const PUBLICO = 'policia|bombeiros|batalhao|ministerio|tribunal|secretaria|prefeitura|delegacia|governo|departamento|senado|casa branca';
const IMPRENSA = 'jornal|portal|radio|agencia|folha|gazeta|diario|correio|news|noticias|tv|televisao|emissora|rede|record|sbt|globo|globoplay|g1|cnn|bbc|reuters';
const palavra = (s: string) => new RegExp(`\\b(${s})\\b`);
const ORGAO = palavra(PUBLICO), VEICULO = palavra(IMPRENSA);
const ORGANIZACAO = palavra(`${PUBLICO}|${IMPRENSA}|instituto|universidade|associacao|empresa`);
// Papéis genéricos: não são gente pelo nome nem organização.
const GENERICO = /\b(civil|militar|corpo|familia|familiares|defesa|justica|redacao|vitima|suspeit[oa]|especialista|adolescente|menin[oa]|testemunha|mae|pai|irma|irmao|prima|primo)\b/;
const PARTES = /(?:\([^)]*\)|[^;,/|(])+/g;

/** Como a organização aparece no quadro. */
export function ramoDe(nome: string): { icone: string; rotulo: string; classe: string } {
  const n = chaveNome(nome);
  return VEICULO.test(n) ? { icone: '📺', rotulo: 'IMPRENSA', classe: 'imprensa' }
    : ORGAO.test(n) || /^(pcpr|sesp|iml|pf|mp|mpf|stf|stj)$/.test(n) ? { icone: '🏛️', rotulo: 'ÓRGÃO PÚBLICO', classe: 'publico' }
    : { icone: '🏢', rotulo: 'ORGANIZAÇÃO', classe: 'outra' };
}

/** "SESP (Secretaria da Segurança Pública)" vira um nome com as duas chaves; parêntese que não é sigla é ignorado. */
export function organizacao(bruto: string): { nome: string; chaves: string[] } | null {
  const fora = bruto.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim(), dentro = bruto.match(/\(([^)]*)\)/)?.[1].trim() ?? '';
  // Endereço de site é só onde foi lido, não quem participa.
  if (fora.length < 2 || /^\S+\.\S+$/.test(fora)) return null;
  const sigla = (s: string) => /^\p{Lu}[\p{L}\p{N}]{1,7}$/u.test(s);
  const par = /^\p{Lu}/u.test(dentro) && sigla(fora) !== sigla(dentro);
  return { nome: par && sigla(fora) ? `${dentro} (${fora})` : fora, chaves: [...new Set([fora, ...(par ? [dentro] : [])].map(chaveNome))] };
}

/** Organizações num texto de autoria, só por palavras: para o que foi lido sem a IA separar. */
export const organizacoesDe = (bruto: string | null | undefined) => (String(bruto ?? '').match(PARTES) ?? []).map((s) => s.trim())
  .filter((s) => /^[\p{Lu}\p{N}]/u.test(s) && !TITULOS.test(s) && !/^(fam[ií]lia|defesa|da reda)/i.test(s) && (ORGANIZACAO.test(chaveNome(s.replace(/\([^)]*\)/g, ' '))) || (/^\S{2,8}\s*\(\p{Lu}/u.test(s) && ORGANIZACAO.test(chaveNome(s)))))
  .map(organizacao).filter((x) => x !== null);

/** Os nomes de pessoas dentro de um texto de autoria: "Portal Exemplo; Delegado João Modelo (PCPR)" vira só "João Modelo".
 *  shortcut: exige nome e sobrenome, então apelido ou nome único fica de fora; rever se fizer falta. */
export function nomesDePessoa(bruto: string | null | undefined): string[] {
  return String(bruto ?? '').replace(/\([^)]*\)/g, ' ').split(/[;,/|]/).map((s) => s.replace(/\s+/g, ' ').trim().replace(TITULOS, ''))
    .filter((n) => {
      const partes = n.split(' ');
      return partes.length >= 2 && partes.length <= 7 && /^\p{Lu}/u.test(n) && /^\p{Lu}/u.test(partes.at(-1)!)
        && !/^(o|a|os|as|da|de|do)$/i.test(partes[0]) && !/\d/.test(n) && !ORGANIZACAO.test(chaveNome(n)) && !GENERICO.test(chaveNome(n));
    });
}

/** Nomes que ainda não pertencem a nenhuma pessoa, um por chave. */
export function nomesNovos(nomes: (string | null | undefined)[], pessoas: { apelidos: string[] }[]) {
  const vistos = new Set(pessoas.flatMap((p) => p.apelidos));
  const novos: { nome: string; chave: string }[] = [];
  for (const n of nomes) {
    const chave = chaveNome(n ?? '');
    if (chave.length < 2 || vistos.has(chave)) continue;
    vistos.add(chave);
    novos.push({ nome: n!.trim(), chave });
  }
  return novos;
}

type Citavel = { quem?: string | null; texto?: string | null; titulo?: string | null; citacao?: string | null };

/** A pessoa aparece no ponto como autora ou citada pelo nome inteiro. */
export function aparece(apelidos: string[], p: Citavel) {
  if (p.quem && apelidos.includes(chaveNome(p.quem))) return true;
  const texto = ` ${chaveNome(`${p.titulo ?? ''} ${p.texto ?? ''} ${p.citacao ?? ''}`).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  return apelidos.some((a) => a.length >= 4 && texto.includes(` ${a.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `));
}

/** Quem fica no centro do quadro: o escolhido por você; senão, com 2 menções ou mais, quem está no pedido, nos termos dele ou é o mais citado.
 *  Ninguém serve: o centro é o tema. */
export function escolherCentro<T extends { id: number; apelidos: string[]; n: number }>(
  gente: T[], e: { quem?: string[]; elementos?: { termos: string[] }[] } | null | undefined, escolhido: number | null,
): T | undefined {
  const citados = gente.filter((x) => x.n >= 2);
  const nomes = [...(e?.quem ?? []), ...(e?.elementos ?? []).flatMap((x) => x.termos)].map(chaveNome);
  return gente.find((x) => x.id === escolhido)
    ?? nomes.map((n) => citados.find((x) => x.apelidos.includes(n))).find(Boolean)
    ?? [...citados].sort((a, b) => b.n - a.n)[0];
}
