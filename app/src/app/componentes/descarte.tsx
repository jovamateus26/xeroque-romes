'use client';
/** Aviso de prazo de guarda vencido, com o botão de descarte. */
import { api, fazer } from './base';
import { vencido, type Ficha } from '../../lib/ficha';
import { dataPorExtenso } from '../../lib/tempo';

export function PrazoVencido({ id, titulo, ficha, depois }: { id: number | string; titulo: string; ficha?: Ficha | null; depois: () => void }) {
  if (!vencido(ficha)) return null;
  const apagar = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (confirm(`Descartar "${titulo}"?\n\nSerão apagados o caso, as páginas, os prints, o material, os relatórios e as fichas de pessoas usadas só por ele. Não dá para desfazer. Se precisar de uma cópia, baixe o pacote antes.`))
      fazer(() => api(`casos/${id}`, 'DELETE'), depois);
  };
  return (
    <div className="cartao perigo">
      <strong>Prazo de guarda vencido</strong> em {dataPorExtenso(ficha!.guardar_ate)}.{' '}
      <button onClick={apagar}>Descartar o caso</button>
    </div>
  );
}
