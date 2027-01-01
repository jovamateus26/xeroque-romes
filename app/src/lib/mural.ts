/** Que papel cada ponto vira no mural, e o que cabe escrito nele. */
export type TipoPapel = 'postit' | 'recorte' | 'pasta';

export const ehDocumento = (url: string) => !/^https?:/i.test(url) || /\.(pdf|docx?|odt|xlsx?|pptx?)([?#]|$)/i.test(url);

/** Assunto e dedução são resumos (post-it). Informação com fonte é recorte de notícia ou pasta de documento. */
export function tipoDePapel(p: { tipo: string; apoios: { url: string }[] }): TipoPapel {
  if (p.tipo === 'linha' || p.tipo === 'deducao' || !p.apoios.length) return 'postit';
  return p.apoios.some((a) => !ehDocumento(a.url)) ? 'recorte' : 'pasta';
}

export function quebrar(s: string, largura: number, max: number) {
  const l: string[] = [];
  for (const w of s.split(/\s+/).filter(Boolean)) {
    if (l.length && (l[l.length - 1] + ' ' + w).length <= largura) l[l.length - 1] += ' ' + w;
    else l.push(w);
  }
  if (l.length > max) { l.length = max; l[max - 1] += '…'; }
  return l;
}

/** A primeira frase, sem as marcas de citação da IA. */
export const frase = (s: string) => s.replace(/\s*\[[^\]]*#\d+[^\]]*\]/g, '').trim().split(/(?<=[.!?])\s+/)[0] ?? '';
