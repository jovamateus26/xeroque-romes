'use client';
import { useState } from 'react';
import { api, fazer } from './base';
import { montarPontos, Papel, nomeDe } from './pontos';
import { balanco } from '../../lib/linhas';

function estadoConclusao(dados: any) {
  const b = balanco(montarPontos(dados)), c = dados.caso.conclusao;
  const texto: string | undefined = c?.porCombinacao?.[b.chave];
  return { b, texto, titulo: (texto && c.titulos?.[b.chave]) || '', anterior: c?.porCombinacao?.[c?.ultima] as string | undefined };
}

/** Resumo do caso, ao lado do quadro. O apoio é contado aqui, na hora; o texto só é reescrito pela IA no botão. */
export function Resumo({ id, dados, recarregar, escolher, fechar }: { id: string; dados: any; recarregar: () => void; escolher: (id: number) => void; fechar: () => void }) {
  const [nome, setNome] = useState('');
  const { combinacoes } = dados;
  const { b, texto, titulo, anterior } = estadoConclusao(dados);
  const pontos = montarPontos(dados);
  const escrevendo = dados.agora.some((t: any) => t.descricao.startsWith('Escrever'));
  const contados = new Set(b.ativos);
  const fechadas = pontos.filter((p) => p.oculto && contados.has(p.id)).length;
  const assuntos = pontos.filter((p) => p.e_linha && !p.oculto);
  const ligados = pontos.filter((p) => p.ativo && p.estado !== 'descartado').map((p) => p.id).join(',');
  // As citações viram numerozinhos; o nome do ponto aparece ao passar o mouse.
  const citar = (s: string) => {
    const ordem: number[] = [];
    return s.replace(/\[\s*(#\d+(?:\s*[,;e]\s*#\d+)*)\s*\]/g, '$1').split(/(#\d+(?:\s*[,;]\s*#\d+)*)/).map((parte, i) => {
      if (!parte.startsWith('#')) return parte;
      return <sup key={i}>{(parte.match(/\d+/g) ?? []).map(Number).map((n) => {
        const p = pontos.find((x) => x.id === n);
        if (!p) return null;
        if (!ordem.includes(n)) ordem.push(n);
        return <button key={n} className="elo" title={nomeDe(p)} onClick={() => { if (p.oculto) fazer(() => api(`pontos/${n}`, 'PATCH', { revelar: true }), recarregar); escolher(n); }}>{ordem.indexOf(n) + 1}</button>;
      })}</sup>;
    });
  };
  return (
    <aside className="resumo-caso"><Papel titulo="Resumo do caso" fechar={fechar}>
      {titulo && <h3>{titulo}</h3>}
      {texto ? <p className="longo">{citar(texto)}</p>
        : anterior ? <p className="longo velho"><small>Texto de outra combinação de pontos:</small><br />{citar(anterior)}</p>
        : <p>Ainda sem texto para estes pontos.</p>}
      {b.avisos.map((a) => <p key={a} className="alerta">{a}</p>)}
      {!texto && <div className="acoes"><button className="forte" disabled={!b.ativos.length || escrevendo} onClick={() => fazer(() => api(`casos/${id}/conclusao`, 'POST'), recarregar)}>{escrevendo ? 'escrevendo…' : 'Atualizar resumo'}</button></div>}
      <details name="secao"><summary>O que está contando ({b.pistas + b.deducoes})</summary>
      <p className="miudo">{b.pistas} informação(ões) e {b.deducoes} dedução(ões) contando · {b.sites} site(s) · {b.independentes} origem(ns) independente(s)</p>
      <p className="miudo">Só conta o que está ligado{fechadas ? `; ${fechadas} informação(ões) contando estão dentro de linhas fechadas (abra pelo +N)` : ''}.</p>
      <div className="miudo">Linhas:
        {assuntos.map((l) => <label key={l.id} className="base"><input type="checkbox" checked={l.ativo} onChange={() => fazer(() => api(`pontos/${l.id}`, 'PATCH', { ativo: !l.ativo }), recarregar)} />
          <button className="elo" onClick={() => escolher(l.id)}>{nomeDe(l)}</button> <span>{l.membros.filter((m) => contados.has(m)).length} de {l.membros.length}</span></label>)}
      </div>
      </details>
      <details name="secao"><summary>Combinações salvas ({combinacoes.length})</summary>
      <div className="acoes">
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="nome desta combinação" />
        <button disabled={!nome.trim()} onClick={() => fazer(() => api(`casos/${id}/combinacoes`, 'POST', { nome }), () => { setNome(''); recarregar(); })}>Salvar</button>
      </div>
      {combinacoes.map((c: any) => (
        <div key={c.id} className="base miudo">
          <span>{c.nome}{c.ativos.join(',') === ligados ? ' (em uso)' : ''}</span>
          <button className="elo" onClick={() => fazer(() => api(`combinacoes/${c.id}/aplicar`, 'POST'), recarregar)}>usar</button>
          <button className="elo" onClick={() => fazer(() => api(`combinacoes/${c.id}`, 'DELETE'), recarregar)}>apagar</button>
        </div>
      ))}
      </details>
    </Papel></aside>
  );
}
