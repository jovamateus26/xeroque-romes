'use client';
/** Ficha da pessoa: foto, onde aparece, juntar nomes repetidos e ocultar. */
import { api, fazer } from './base';
import { nomeDe, type Ponto } from './pontos';

export type Pessoa = { id: number; nome: string; apelidos: string[]; oculta: boolean; pos: { x: number; y: number } | null; foto: string | null };
export const urlFoto = (p: Pessoa) => `/api/pessoas/${p.id}/foto?v=${p.foto}`;

export function CartaoPessoa({ p, outras, pontos, recarregar, escolher, fechar }: {
  p: Pessoa; outras: Pessoa[]; pontos: Ponto[]; recarregar: () => void; escolher: (id: number) => void; fechar: () => void;
}) {
  const enviar = (a?: File) => {
    if (!a) return;
    const f = new FormData();
    f.set('foto', a);
    fazer(() => api(`pessoas/${p.id}/foto`, 'POST', f), recarregar);
  };
  return (
    <div className="cartao ficha-pessoa">
      <div className="linha"><strong>{p.nome}</strong><button className="fim" onClick={fechar}>✕</button></div>
      {p.foto && <img src={urlFoto(p)} alt={`Foto de ${p.nome}`} />}
      <label>{p.foto ? 'Trocar a foto' : 'Enviar foto'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => enviar(e.target.files?.[0])} /></label>
      <h3>Aparece em {pontos.length} ponto(s)</h3>
      {pontos.map((x) => <button key={x.id} className="item-pista" onClick={() => escolher(x.id)}><strong>{nomeDe(x)}</strong><small>{x.texto}</small></button>)}
      {outras.length > 0 && <label>É a mesma pessoa que
        <select value="" onChange={(e) => { const em = Number(e.target.value); if (confirm('Juntar os dois nomes numa pessoa só? Não dá para separar depois.')) { fazer(() => api(`pessoas/${p.id}/juntar`, 'POST', { em }), recarregar); fechar(); } }}>
          <option value="">escolher…</option>
          {outras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
        </select></label>}
      <button onClick={() => { fazer(() => api(`pessoas/${p.id}`, 'PATCH', { oculta: true }), recarregar); fechar(); }}>Ocultar (não é uma pessoa)</button>
    </div>
  );
}
