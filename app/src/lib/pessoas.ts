/** Pessoas do caso: nomes tirados dos pontos e do entendimento. Não entram na conclusão. */
export const chaveNome = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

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
