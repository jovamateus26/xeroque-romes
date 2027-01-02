'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { api, fazer, Menu, useDados } from './base';

export function Topo() {
  // Na entrada a barra pediria dados sem sessão; no caso, o quadro cobre a tela e tem menu próprio.
  const onde = usePathname();
  return onde === '/entrar' || onde.startsWith('/casos/') ? null : <Barra />;
}

function Barra() {
  const onde = usePathname();
  const { dados, erro, recarregar } = useDados('status', 2500);
  const item = (href: string, nome: string, ativo: boolean) => <Link href={href} className={ativo ? 'ativo' : ''}>{nome}</Link>;
  return (
    <header>
      <strong><Link href="/">Xeróque Romes</Link></strong>
      <div className="situacao">
        {erro && <span className="selo falhou">sem resposta do servidor</span>}
        {dados && !dados.trabalhador && <span className="selo falhou">trabalhador parado</span>}
        {dados?.pausado && <span className="selo pausado">tudo pausado</span>}
        {dados && dados.rodando + dados.pendentes > 0 && <span>{dados.rodando} rodando · {dados.pendentes} na fila</span>}
        {dados?.falhas > 0 && <Link href="/fila">{dados.falhas} com falha</Link>}
        <Menu id="menu-app">
          {item('/', 'Casos', onde === '/')}
          {item('/perfis', 'Perfis de investigação', onde === '/perfis')}
          {item('/fila', 'Fila de tarefas', onde === '/fila')}
          {item('/config', 'Configurações', onde === '/config')}
          <hr />
          {dados && <button onClick={() => fazer(() => api('fila/pausa', 'POST', { pausado: !dados.pausado }), recarregar)}>{dados.pausado ? 'Retomar tudo' : 'Pausar tudo'}</button>}
          <button onClick={() => fazer(() => api('sessao', 'DELETE'), () => location.assign('/entrar'))}>Sair</button>
        </Menu>
      </div>
    </header>
  );
}
