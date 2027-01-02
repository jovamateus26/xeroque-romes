/** Tipos de relação entre dois pontos (ESTUDO-INVESTIGACAO.md, seção 8). Lê-se "de <tipo> para". */
export const RELACOES: Record<string, string> = {
  parente: 'é parente de', trabalha: 'trabalha em ou para', membro: 'é membro de', dono: 'é dono de', esteve: 'esteve em',
  contato: 'tem contato com', disse: 'disse', confirma: 'confirma', contradiz: 'contradiz', causou: 'causou ou levou a', ligado: 'tem ligação com',
};

/** A IA só sugere o que faz sentido entre duas informações; parentesco, emprego etc. quem marca é você. */
export const RELACOES_IA = ['confirma', 'contradiz', 'causou'];

/** Ligações entre duas pessoas. Quem marca é você, sempre apontando o ponto que traz a fonte. */
export const VINCULOS: Record<string, string> = {
  parente: 'é parente de', companheiro: 'é cônjuge ou companheiro(a) de', trabalha: 'trabalha para', socio: 'é sócio(a) de',
  contato: 'tem contato com', ligado: 'tem ligação com',
};
