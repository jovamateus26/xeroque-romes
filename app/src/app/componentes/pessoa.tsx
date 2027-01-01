'use client';
/** Ficha da pessoa: foto, onde aparece, juntar nomes repetidos e ocultar. */
import { api, fazer, hora, Link_ } from './base';
import { nomeDe, type Ponto } from './pontos';

export type Pessoa = {
  id: number; nome: string; apelidos: string[]; oculta: boolean; pos: { x: number; y: number } | null;
  banco_id: number | null; auto: boolean; foto: string | null; ocupacao: string | null; dados: any; buscada_em: string | null; busca_erro: string | null;
  candidata_info: { pagina: string; site: string; titulo: string; acessado: string } | null;
  sugestao: { id: number; nome: string; ocupacao: string | null; foto: string | null } | null;
};
export const urlFoto = (p: { banco_id: number | null; foto: string | null }) => `/api/banco/${p.banco_id}/foto?v=${p.foto}`;

export function CartaoPessoa({ p, outras, pontos, recarregar, escolher, fechar }: {
  p: Pessoa; outras: Pessoa[]; pontos: Ponto[]; recarregar: () => void; escolher: (id: number) => void; fechar: () => void;
}) {
  const enviar = (a?: File) => {
    if (!a) return;
    const f = new FormData();
    f.set('foto', a);
    fazer(() => api(`pessoas/${p.id}/foto`, 'POST', f), recarregar);
  };
  const mandar = (acao: 'vincular' | 'recusar', banco: number) => fazer(() => api(`pessoas/${p.id}/${acao}`, 'POST', { banco }), recarregar);
  return (
    <div className="cartao ficha-pessoa">
      <div className="linha"><strong>{p.nome}</strong><button className="fim" onClick={fechar}>✕</button></div>
      {p.foto && <img src={urlFoto(p)} alt={`Foto de ${p.nome}`} />}
      {p.sugestao && <div className="cartao sugerida">
        <div>Já está no banco: <strong>{p.sugestao.nome}</strong>{p.sugestao.ocupacao ? `, ${p.sugestao.ocupacao}` : ''}. É a mesma?</div>
        {p.sugestao.foto && <img src={urlFoto({ banco_id: p.sugestao.id, foto: p.sugestao.foto })} alt={`Foto de ${p.sugestao.nome}`} />}
        <button className="primario" onClick={() => mandar('vincular', p.sugestao!.id)}>Sim, vincular</button>
        <button onClick={() => mandar('recusar', p.sugestao!.id)}>Não é</button>
      </div>}
      {!p.foto && p.candidata_info && <div className="cartao sugerida">
        <div>Foto de uma notícia. <strong>É essa pessoa?</strong></div>
        <img src={`/api/pessoas/${p.id}/candidata?v=${encodeURIComponent(p.candidata_info.acessado)}`} alt={`Possível foto de ${p.nome}`} />
        <div><small>{p.candidata_info.site} · {p.candidata_info.titulo}</small></div>
        <Link_ url={p.candidata_info.pagina} />
        <div><button className="primario" onClick={() => fazer(() => api(`pessoas/${p.id}/candidata`, 'POST', { aceitar: true }), recarregar)}>Sim, usar</button>
          <button onClick={() => fazer(() => api(`pessoas/${p.id}/candidata`, 'POST', { aceitar: false }), recarregar)}>Não é</button></div>
      </div>}
      {p.ocupacao && <p><strong>{p.ocupacao}</strong></p>}
      {p.dados?.descricao && <p><small>{p.dados.descricao}{p.dados.nascimento ? ` · ${p.dados.nascimento}${p.dados.morte ? `–${p.dados.morte}` : ''}` : ''}{p.dados.paises?.length ? ` · ${p.dados.paises.join(', ')}` : ''}</small></p>}
      {p.dados?.wikipedia && <div><Link_ url={p.dados.wikipedia} /></div>}
      {p.dados?.origem && <div><small>Foto: {p.dados.autor || 'autor não informado'} · {p.dados.licenca} · <a href={p.dados.origem} target="_blank" rel="noreferrer noopener">origem</a></small></div>}
      {p.banco_id && p.auto && <div className="cartao sugerida"><small>Preenchido automaticamente: confira se é essa pessoa.</small>
        <button onClick={() => mandar('recusar', p.banco_id!)}>Não é essa pessoa</button></div>}
      {!p.foto && !p.sugestao && !p.candidata_info && <div><small>{p.busca_erro ? `A busca falhou: ${p.busca_erro}` : p.buscada_em ? `Sem foto pública. Última busca: ${hora(p.buscada_em)}; tenta de novo amanhã.` : 'Na fila para buscar.'}</small>
        <button onClick={() => fazer(() => api(`pessoas/${p.id}/buscar`, 'POST'), recarregar)}>Buscar agora</button></div>}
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
