'use client';
import { useState } from 'react';
import { api, fazer, useDados } from '../componentes/base';
import type { Perfil } from '../../lib/ficha';

export default function Perfis() {
  const { dados, erro, recarregar } = useDados<Perfil[]>('perfis', 15_000);
  const [editando, setEditando] = useState<string | null>(null); // id do perfil, ou 'novo'
  const lista = dados?.filter((p) => !p.excluido);
  const pronto = () => { setEditando(null); return recarregar(); };
  const excluir = (p: Perfil) => confirm(`Excluir o perfil "${p.nome}"? Não dá para desfazer.${p.casos ? `\n\n${p.casos} caso(s) usam este perfil e continuam com o nome dele.` : ''}`)
    && fazer(() => api(`perfis/${p.id}`, 'DELETE'), recarregar);
  return (
    <div className="lauda">
      <div className="linha"><h1>Perfis de investigação</h1>
        {editando !== 'novo' && <button className="primario fim" onClick={() => setEditando('novo')}>+ Novo perfil</button>}</div>
      <p><small>O perfil diz em que papel você investiga. Ele é escolhido na ficha do caso e sai no relatório. As orientações vão junto nos pedidos à IA: nas buscas, na leitura e nas ligações. Mudanças valem para os próximos pedidos; o que já foi lido não muda.</small></p>
      {editando === 'novo' && <Formulario salvar={(d) => api('perfis', 'POST', d)} pronto={pronto} cancelar={() => setEditando(null)} />}
      {erro && <p className="erro">{erro}</p>}
      {lista?.length === 0 && <p className="vazio">Nenhum perfil. Crie o primeiro em “Novo perfil”.</p>}
      {lista?.map((p) => editando === p.id
        ? <Formulario key={p.id} p={p} salvar={(d) => api(`perfis/${p.id}`, 'PATCH', d)} pronto={pronto} cancelar={() => setEditando(null)} />
        : <div key={p.id} className="cartao">
            <div className="linha"><strong>{p.nome}</strong>{!p.ativo && <span className="selo pausado">desativado</span>}
              <small className="fim">{p.casos ? `em ${p.casos} caso(s)` : 'sem casos'}</small></div>
            <p className="orientacao">{p.aviso || <small>Sem orientações.</small>}</p>
            <button onClick={() => setEditando(p.id)}>Editar</button>
            <button onClick={() => fazer(() => api(`perfis/${p.id}`, 'PATCH', { ativo: !p.ativo }), recarregar)}>{p.ativo ? 'Desativar' : 'Ativar'}</button>
            <button onClick={() => excluir(p)}>Excluir</button>
          </div>)}
    </div>
  );
}

function Formulario({ p, salvar, pronto, cancelar }: { p?: Perfil; salvar: (d: object) => Promise<unknown>; pronto: () => unknown; cancelar: () => void }) {
  return (
    <form className="cartao" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); fazer(() => salvar(d), pronto); }}>
      <label>Nome<input name="nome" required maxLength={80} defaultValue={p?.nome} placeholder="ex.: Jornalista investigativo" autoFocus /></label>
      <label>Orientações e limites (opcional)<textarea name="aviso" maxLength={1000} defaultValue={p?.aviso} placeholder="O que este papel pode e não pode fazer, leis, cuidados com as fontes…" /></label>
      <button className="primario">{p ? 'Salvar' : 'Criar perfil'}</button>
      <button type="button" onClick={cancelar}>Cancelar</button>
    </form>
  );
}
