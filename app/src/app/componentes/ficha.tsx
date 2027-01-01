'use client';
import { useState } from 'react';
import { CAMPOS_FICHA, PERFIS, type Ficha } from '../../lib/ficha';

export function CamposFicha({ ficha }: { ficha?: Ficha | null }) {
  const [perfil, setPerfil] = useState(ficha?.perfil ?? '');
  return (
    <>
      <label>Perfil
        <select name="perfil" value={perfil} onChange={(e) => setPerfil(e.target.value)}>
          <option value="">não informado</option>
          {Object.entries(PERFIS).map(([k, p]) => <option key={k} value={k}>{p.nome}</option>)}
        </select></label>
      {PERFIS[perfil] && <p><small>{PERFIS[perfil].aviso}</small></p>}
      {CAMPOS_FICHA.map(([k, nome, longo]) => <label key={k}>{nome}
        {longo ? <textarea name={k} defaultValue={ficha?.[k] ?? ''} />
          : <input name={k} type={k === 'guardar_ate' ? 'date' : 'text'} defaultValue={ficha?.[k] ?? ''} />}</label>)}
    </>
  );
}
