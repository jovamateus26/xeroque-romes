'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api, fazer, useDados } from './base';

export function Topo() {
  // Na entrada não há o que mostrar, e a barra ficaria pedindo dados sem sessão.
  return usePathname() === '/entrar' ? null : <Barra />;
}

function Barra() {
  const onde = usePathname();
  const { dados, erro, recarregar } = useDados('status', 2500);
  const item = (href: string, nome: string, ativo: boolean) => <Link href={href} className={ativo ? 'ativo' : ''}>{nome}</Link>;
  return (
    <header>
      <strong>🔎 Xeróque Romes</strong>
      <nav>
        {item('/', 'Casos', onde === '/' || onde.startsWith('/casos'))}
        {item('/fila', 'Fila', onde === '/fila')}
        {item('/config', 'Configurações', onde === '/config')}
      </nav>
      <div className="situacao">
        {erro && <span className="selo falhou">sem resposta do servidor</span>}
        {dados && <>
          <span className={`selo ${dados.trabalhador ? 'feita' : 'falhou'}`}>{dados.trabalhador ? 'trabalhador ativo' : 'trabalhador parado'}</span>
          <span>{dados.rodando} rodando · {dados.pendentes} na fila{dados.falhas ? ` · ${dados.falhas} com falha` : ''}</span>
          <button onClick={() => fazer(() => api('fila/pausa', 'POST', { pausado: !dados.pausado }), recarregar)}>
            {dados.pausado ? '▶ Retomar tudo' : '⏸ Pausar tudo'}
          </button>
          <button onClick={() => fazer(() => api('sessao', 'DELETE'), () => location.assign('/entrar'))}>Sair</button>
        </>}
      </div>
    </header>
  );
}
