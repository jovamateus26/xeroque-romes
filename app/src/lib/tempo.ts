/** Tipo de cada ponto (ESTUDO-INVESTIGACAO.md, seção 8) e data do fato, que não é a data da publicação. */
export const TIPOS: Record<string, [string, string]> = {
  pessoa: ['👤', 'Pessoa'], organizacao: ['🏢', 'Organização'], local: ['📍', 'Local'], evento: ['📅', 'Evento'],
  documento: ['📄', 'Documento'], objeto: ['📦', 'Objeto ou veículo'], conta: ['💬', 'Conta ou contato digital'],
  alegacao: ['❗', 'Alegação'], hipotese: ['❓', 'Hipótese'],
};

/** Aceita 2026, 2026-03, 2026-03-15, 03/2026 e 15/03/2026; devolve no formato ano-mês-dia, ou null. */
export function lerData(v: unknown): string | null {
  const s = String(v ?? '').trim();
  const br = /^(?:(\d{1,2})\/)?(\d{1,2})\/(\d{4})$/.exec(s);
  const t = br ? [br[3], br[2], br[1]].filter(Boolean).map((x) => x!.padStart(2, '0')).join('-') : s;
  const m = /^(\d{4})(?:-(\d\d)(?:-(\d\d))?)?$/.exec(t);
  if (!m) return null;
  const [, a, mes = '01', dia = '01'] = m;
  const d = new Date(`${a}-${mes}-${dia}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(`${a}-${mes}-${dia}`) ? t : null;
}

export const dataPorExtenso = (d: string) => d.split('-').reverse().join('/');

/** Em ordem do mais antigo para o mais novo, agrupado por ano. */
export function linhaDoTempo<T extends { data_fato: string | null }>(pontos: T[]) {
  const anos: { ano: string; itens: T[] }[] = [];
  for (const p of pontos.filter((x) => x.data_fato).sort((a, b) => a.data_fato!.localeCompare(b.data_fato!))) {
    const ano = p.data_fato!.slice(0, 4);
    if (anos.at(-1)?.ano !== ano) anos.push({ ano, itens: [] });
    anos.at(-1)!.itens.push(p);
  }
  return { anos, semData: pontos.filter((x) => !x.data_fato) };
}
