/** Ficha do caso: quem investiga, para quê e até onde (ESTUDO-INVESTIGACAO.md, seções 2 e 5.1). Tudo opcional. */
/** Os perfis ficam no banco (tela Perfis). Excluído que algum caso usa continua existindo, só para o nome não sumir dele. */
export type Perfil = { id: string; nome: string; aviso: string; ativo: boolean; excluido: boolean; casos: number };
export const CAMPOS_FICHA: [string, string, boolean][] = [
  ['responsavel', 'Quem investiga', false], ['finalidade', 'Finalidade (para que serve este caso)', true],
  ['base_legal', 'Base legal, contrato ou procedimento', false], ['escopo', 'O que entra', true],
  ['fora', 'O que fica fora', true], ['guardar_ate', 'Guardar até (depois, descartar)', false],
];
export type Ficha = Record<string, string>;

/** O prazo venceu: o dia marcado já passou, no horário de Brasília. */
export const vencido = (ficha: Ficha | null | undefined, agora = new Date()) =>
  /^\d{4}-\d\d-\d\d$/.test(ficha?.guardar_ate ?? '') && ficha!.guardar_ate < agora.toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' });

/** O perfil dentro do pedido à IA: orienta o que priorizar, sem afrouxar as regras. Sem perfil, o pedido não muda. */
export const guiaDoPerfil = (p?: { nome: string; aviso: string } | null) => (p
  ? `\nPERFIL DE QUEM INVESTIGA: ${p.nome}.${p.aviso ? `\n${p.aviso}` : ''}\nUse o perfil só para escolher o que procurar e priorizar dentro do que foi pedido. Buscas continuam curtas, em palavras simples, sem site: nem OR. As regras acima e o formato da resposta valem sempre: nada de inventar, acusar ou afirmar o que os textos não dizem.`
  : '');

/** Nome e orientação vindos da tela; só os campos enviados. */
export function lerPerfil(d: Record<string, unknown>): { nome?: string; aviso?: string; ativo?: boolean } | { erro: string } {
  const p: { nome?: string; aviso?: string; ativo?: boolean } = {};
  if (d.nome !== undefined) {
    p.nome = String(d.nome).trim().replace(/\s+/g, ' ');
    if (!p.nome || p.nome.length > 80) return { erro: 'O nome do perfil precisa ter de 1 a 80 caracteres.' };
  }
  if (d.aviso !== undefined) {
    p.aviso = String(d.aviso).trim();
    if (p.aviso.length > 1000) return { erro: 'As orientações passam de 1000 caracteres.' };
  }
  if (typeof d.ativo === 'boolean') p.ativo = d.ativo;
  return p;
}

/** Só o que é conhecido, em texto e com limite; vazio vira null. */
export function lerFicha(d: Record<string, unknown>, perfis: string[]): Ficha | null {
  const f: Ficha = {};
  if (typeof d.perfil === 'string' && perfis.includes(d.perfil)) f.perfil = d.perfil;
  for (const [k] of CAMPOS_FICHA) {
    const v = typeof d[k] === 'string' ? (d[k] as string).trim().slice(0, 1000) : '';
    if (v) f[k] = v;
  }
  return Object.keys(f).length ? f : null;
}
