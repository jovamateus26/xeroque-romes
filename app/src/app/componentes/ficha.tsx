'use client';
import { useState } from 'react';
import { useDados } from './base';
import { CAMPOS_FICHA, type Ficha, type Perfil } from '../../lib/ficha';

export function CamposFicha({ ficha }: { ficha?: Ficha | null }) {
  const [perfil, setPerfil] = useState(ficha?.perfil ?? '');
  const { dados: perfis } = useDados<Perfil[]>('perfis', 5_000);
  const escolhido = perfis?.find((p) => p.id === perfil);
  return (
    <>
      <label>Perfil
        <select name="perfil" value={perfil} onChange={(e) => setPerfil(e.target.value)}>
          <option value="">não informado</option>
          {perfil && !escolhido && <option value={perfil}>carregando…</option>}
          {/* O perfil já gravado neste caso continua na lista mesmo desativado ou excluído. */}
          {perfis?.filter((p) => p.id === perfil || p.id === ficha?.perfil || (p.ativo && !p.excluido)).map((p) => <option key={p.id} value={p.id}>{p.nome}{p.excluido ? ' (excluído)' : p.ativo ? '' : ' (desativado)'}</option>)}
        </select></label>
      <p><small>{escolhido?.aviso} <a href="/perfis" target="_blank">Gerenciar perfis</a></small></p>
      {CAMPOS_FICHA.map(([k, nome, longo]) => <label key={k}>{nome}
        {longo ? <textarea name={k} defaultValue={ficha?.[k] ?? ''} />
          : <input name={k} type={k === 'guardar_ate' ? 'date' : 'text'} defaultValue={ficha?.[k] ?? ''} />}</label>)}
    </>
  );
}
