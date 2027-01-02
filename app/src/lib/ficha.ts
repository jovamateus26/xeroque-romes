/** Ficha do caso: quem investiga, para quê e até onde (ESTUDO-INVESTIGACAO.md, seções 2 e 5.1). Tudo opcional. */
export const PERFIS: Record<string, { nome: string; aviso: string }> = {
  cidadao: { nome: 'Curioso / cidadão', aviso: 'Reúna informação pública para entender um tema. Não exponha, acuse ou persiga pessoas. A isenção da LGPD só vale para fim particular e não econômico.' },
  detetive: { nome: 'Detetive particular', aviso: 'Lei 13.432/2017: só matéria não criminal, de interesse privado do contratante, com contrato escrito e relatório ao final. Não participe de diligência policial.' },
  advogado: { nome: 'Advogado (investigação defensiva)', aviso: 'Provimento 188/2018 da OAB: respeite sigilo, privacidade e o que depende de ordem judicial.' },
  agente: { nome: 'Agente público', aviso: 'Este app não é homologado e pode enviar dados a terceiros: não coloque dado sigiloso.' },
};
export const CAMPOS_FICHA: [string, string, boolean][] = [
  ['responsavel', 'Quem investiga', false], ['finalidade', 'Finalidade (para que serve este caso)', true],
  ['base_legal', 'Base legal, contrato ou procedimento', false], ['escopo', 'O que entra', true],
  ['fora', 'O que fica fora', true], ['guardar_ate', 'Guardar até (depois, descartar)', false],
];
export type Ficha = Record<string, string>;

/** O prazo venceu: o dia marcado já passou, no horário de Brasília. */
export const vencido = (ficha: Ficha | null | undefined, agora = new Date()) =>
  /^\d{4}-\d\d-\d\d$/.test(ficha?.guardar_ate ?? '') && ficha!.guardar_ate < agora.toLocaleDateString('sv', { timeZone: 'America/Sao_Paulo' });

/** Só o que é conhecido, em texto e com limite; vazio vira null. */
export function lerFicha(d: Record<string, unknown>): Ficha | null {
  const f: Ficha = {};
  if (typeof d.perfil === 'string' && Object.hasOwn(PERFIS, d.perfil)) f.perfil = d.perfil;
  for (const [k] of CAMPOS_FICHA) {
    const v = typeof d[k] === 'string' ? (d[k] as string).trim().slice(0, 1000) : '';
    if (v) f[k] = v;
  }
  return Object.keys(f).length ? f : null;
}
