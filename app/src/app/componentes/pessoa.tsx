'use client';
/** Ficha da pessoa: foto, onde aparece, juntar nomes repetidos e ocultar. */
import { api, fazer, hora, Link_ } from './base';
import { nomeDe, Papel, type Ponto } from './pontos';
import { siteDe } from '../../lib/linhas';
import { aparece, chaveNome, ramoDe } from '../../lib/pessoas';
import { VINCULOS } from '../../lib/relacoes';
import { dataPorExtenso } from '../../lib/tempo';

export type Vinculo = { id: number; de: number; para: number; tipo: string; ponto_id: number };

export type Pessoa = {
  id: number; tipo: 'pessoa' | 'organizacao'; nome: string; apelidos: string[]; oculta: boolean; pos: { x: number; y: number } | null;
  banco_id: number | null; auto: boolean; foto: string | null; ocupacao: string | null; dados: any; buscada_em: string | null; busca_erro: string | null;
  candidata_info: { pagina: string; site: string; titulo: string; acessado: string } | null;
  sugestao: { id: number; nome: string; ocupacao: string | null; foto: string | null } | null;
};
export const urlFoto = (p: { banco_id: number | null; foto: string | null }) => `/api/banco/${p.banco_id}/foto?v=${p.foto}`;

/** Onde está escrito: uma ligação por página, com o link. */
const Fontes = ({ apoios }: { apoios: any[] }) => <>{[...new Map(apoios.map((a) => [a.url, a])).values()].map((a) =>
  /^https?:/.test(a.url) ? <a key={a.url} href={a.url} target="_blank" rel="noreferrer noopener">{siteDe(a.url)}{a.publicado_em ? ` (${String(a.publicado_em).slice(0, 10)})` : ''} </a> : <span key={a.url}>material seu </span>)}</>;

export function CartaoPessoa({ p, outras, pontos, vinculos, todos, noCentro, fixado, centralizar, recarregar, escolher, fechar }: {
  noCentro: boolean; fixado: boolean; centralizar: (pessoa: number | null) => void;
  p: Pessoa; outras: Pessoa[]; vinculos: Vinculo[]; todos: Ponto[]; pontos: Ponto[]; recarregar: () => void; escolher: (id: number) => void; fechar: () => void;
}) {
  const enviar = (a?: File) => {
    if (!a) return;
    const f = new FormData();
    f.set('foto', a);
    fazer(() => api(`pessoas/${p.id}/foto`, 'POST', f), recarregar);
  };
  const mandar = (acao: 'vincular' | 'recusar', banco: number) => fazer(() => api(`pessoas/${p.id}/${acao}`, 'POST', { banco }), recarregar);
  const disse = pontos.filter((x) => x.quem && p.apelidos.includes(chaveNome(x.quem)));
  const juntos = outras.filter((o) => !o.oculta).map((o) => ({ o, n: pontos.filter((x) => aparece(o.apelidos, x)).length })).filter((x) => x.n);
  const ligacoes = vinculos.filter((v) => v.de === p.id || v.para === p.id)
    .map((v) => ({ v, ponto: todos.find((x) => x.id === v.ponto_id && x.estado !== 'descartado') })).filter((x) => x.ponto);
  const nome = (id: number) => (id === p.id ? p.nome : outras.find((o) => o.id === id)?.nome ?? '?');
  const org = p.tipo === 'organizacao', ramo = ramoDe(p.nome);
  const comFonte = pontos.filter((x) => x.apoios.length);
  return (
    <Papel titulo={p.nome} fechar={fechar}><div className="ficha-pessoa">
      {org && <p><small>{ramo.icone} {ramo.rotulo}</small></p>}
      {fixado ? <p><small>No centro por escolha sua. <button className="elo" onClick={() => centralizar(null)}>voltar à escolha automática</button></small></p>
        : <p>{noCentro ? <small>No centro por escolha automática. <button className="elo" onClick={() => centralizar(p.id)}>fixar</button></small> : <button onClick={() => centralizar(p.id)}>Colocar no centro</button>}</p>}
      {p.foto && <img src={urlFoto(p)} alt={`Foto de ${p.nome}`} />}
      {p.sugestao && <div className="cartao sugerida">
        <div>Já está no banco: <strong>{p.sugestao.nome}</strong>{p.sugestao.ocupacao ? `, ${p.sugestao.ocupacao}` : ''}. É a mesma?</div>
        {p.sugestao.foto && <img src={urlFoto({ banco_id: p.sugestao.id, foto: p.sugestao.foto })} alt={`Foto de ${p.sugestao.nome}`} />}
        <button className="primario" onClick={() => mandar('vincular', p.sugestao!.id)}>Sim, vincular</button>
        <button onClick={() => mandar('recusar', p.sugestao!.id)}>Não é</button>
      </div>}
      {!org && !p.foto && p.candidata_info && <div className="cartao sugerida">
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
      {disse.length > 0 && <>
        <h3>O que disse</h3>
        {disse.map((x) => <div key={x.id} className="dito">
          <button className="elo" onClick={() => escolher(x.id)}>{nomeDe(x)}</button>
          <div>{x.citacao ? <i>“{x.citacao}”</i> : x.texto}</div>
          <small>{x.data_fato ? `${dataPorExtenso(x.data_fato)} · ` : ''}<Fontes apoios={x.apoios} />{x.quem_confirmado ? '' : '· autoria a confirmar'}</small>
        </div>)}
      </>}
      <details name="secao"><summary>Ligações ({ligacoes.length})</summary>
      {ligacoes.map(({ v, ponto }) => <div key={v.id} className="dito">
        <div>{nome(v.de)} <strong>{VINCULOS[v.tipo] ?? v.tipo}</strong> {nome(v.para)}</div>
        <small>fonte: <button className="elo" onClick={() => escolher(ponto!.id)}>{nomeDe(ponto!)}</button> · <Fontes apoios={ponto!.apoios} /></small>
        <button className="elo" onClick={() => fazer(() => api(`vinculos/${v.id}`, 'DELETE'), recarregar)}>apagar</button>
      </div>)}
      {outras.length > 0 && comFonte.length > 0 ? <form onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; fazer(() => api(`pessoas/${p.id}/vinculos`, 'POST', Object.fromEntries(new FormData(f))), () => { f.reset(); recarregar(); }); }}>
        <div>{p.nome}{' '}
          <select name="tipo" aria-label="Tipo de ligação">{Object.entries(VINCULOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>{' '}
          <select name="para" aria-label="Outra pessoa ou organização" required><option value="">quem?</option>{outras.filter((o) => !o.oculta).map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></div>
        <select name="ponto" aria-label="Ponto que serve de fonte" required><option value="">onde está escrito?</option>{comFonte.map((x) => <option key={x.id} value={x.id}>{nomeDe(x)}</option>)}</select>
        <button>Ligar</button>
      </form> : <small>Para ligar, é preciso outra pessoa ou organização no caso e um ponto com fonte em que esta apareça.</small>}
      {juntos.length > 0 && <div><small>Citados nos mesmos pontos (menção, não é ligação): {juntos.map((x) => `${x.o.nome} (${x.n})`).join(', ')}</small></div>}
      </details>
      <details name="secao"><summary>Aparece em {pontos.length} ponto(s)</summary>
      {pontos.map((x) => <button key={x.id} className="item-pista" onClick={() => escolher(x.id)}><strong>{nomeDe(x)}</strong><small>{x.texto}</small></button>)}
      </details>
      <details name="secao"><summary>{org ? 'Cadastro' : 'Foto e cadastro'}</summary>
      {!org && !p.foto && !p.sugestao && !p.candidata_info && <div><small>{p.busca_erro ? `A busca falhou: ${p.busca_erro}` : p.buscada_em ? `Sem foto pública. Última busca: ${hora(p.buscada_em)}; tenta de novo amanhã.` : 'Na fila para buscar.'}</small>
        <button onClick={() => fazer(() => api(`pessoas/${p.id}/buscar`, 'POST'), recarregar)}>Buscar agora</button></div>}
      {!org && <label>{p.foto ? 'Trocar a foto' : 'Enviar foto'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => enviar(e.target.files?.[0])} /></label>}
      {outras.length > 0 && <label>É o mesmo nome que
        <select value="" onChange={(e) => { const em = Number(e.target.value); if (confirm('Juntar os dois nomes num só? Não dá para separar depois.')) { fazer(() => api(`pessoas/${p.id}/juntar`, 'POST', { em }), recarregar); fechar(); } }}>
          <option value="">escolher…</option>
          {outras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
        </select></label>}
      <button onClick={() => fazer(() => api(`pessoas/${p.id}`, 'PATCH', { tipo: org ? 'pessoa' : 'organizacao' }), recarregar)}>{org ? 'É uma pessoa' : 'É uma organização'}</button>
      <button onClick={() => { fazer(() => api(`pessoas/${p.id}`, 'PATCH', { oculta: true }), recarregar); fechar(); }}>Ocultar do quadro</button>
      </details>
    </div></Papel>
  );
}
