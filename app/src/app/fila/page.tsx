'use client';
import { useDados, TabelaTarefas, type Tarefa } from '../componentes/base';

export default function Fila() {
  const { dados, erro, recarregar } = useDados<Tarefa[]>('tarefas', 1500);
  return (
    <div className="lauda">
      <h1>Fila de tarefas</h1>
      <p><small>Atualiza sozinha. A fila de IA faz um trabalho por vez; a de rede, no máximo dois.</small></p>
      {erro && <p className="erro">{erro}</p>}
      {dados && <TabelaTarefas tarefas={dados} mostrarCaso recarregar={recarregar} />}
    </div>
  );
}
