/** Pessoas do caso: nomes tirados dos pontos e do entendimento. Não entram na conclusão. */
export const chaveNome = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

const TITULOS = /^((o|a)\s+)?((ex-)?(delegad[oa]|tenente|sargento|capit[ãa]o?|coronel|major|cabo|soldado|investigador[a]?|promotor[a]?|ju[ií]z[a]?|perit[oa]|advogad[oa]|dr[a]?\.?|deputad[oa]|senador[a]?|vereador[a]?|prefeit[oa]|governador[a]?|presidente|ministr[oa]|professor[a]?)\s+)+/i;
// Órgãos, veículos e papéis genéricos: nada disso é uma pessoa.
const NAO_E_PESSOA = /\b(policia|civil|militar|corpo|bombeiros|familia|familiares|defesa|ministerio|justica|tribunal|redacao|secretaria|prefeitura|delegacia|governo|instituto|universidade|associacao|empresa|jornal|portal|radio|agencia|folha|gazeta|diario|correio|news|noticias|vitima|suspeit[oa]|especialista|adolescente|menin[oa]|testemunha|mae|pai|irma|irmao|prima|primo)\b/;

/** Os nomes de pessoas dentro de um texto de autoria: "TNOnline; Delegado Jonas Avelar (PCPR)" vira só "Jonas Avelar".
 *  shortcut: exige nome e sobrenome, então apelido ou nome único fica de fora; rever se fizer falta. */
export function nomesDePessoa(bruto: string | null | undefined): string[] {
  return String(bruto ?? '').replace(/\([^)]*\)/g, ' ').split(/[;,/|]/).map((s) => s.replace(/\s+/g, ' ').trim().replace(TITULOS, ''))
    .filter((n) => {
      const partes = n.split(' ');
      return partes.length >= 2 && partes.length <= 7 && /^\p{Lu}/u.test(n) && /^\p{Lu}/u.test(partes.at(-1)!)
        && !/^(o|a|os|as|da|de|do)$/i.test(partes[0]) && !/\d/.test(n) && !NAO_E_PESSOA.test(chaveNome(n));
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
