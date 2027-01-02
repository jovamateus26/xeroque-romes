import './globals.css';
import { Caveat, Old_Standard_TT, Special_Elite } from 'next/font/google';
import { Topo } from './componentes/topo';

export const metadata = { title: 'Xeróque Romes', icons: { icon: 'data:,' } };

// Letras dos papéis do quadro. O Next baixa na compilação e serve daqui.
const mao = Caveat({ subsets: ['latin'], variable: '--mao' });
const jornal = Old_Standard_TT({ subsets: ['latin'], weight: ['400', '700'], variable: '--jornal' });
const maquina = Special_Elite({ subsets: ['latin'], weight: '400', variable: '--maquina' });

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${mao.variable} ${jornal.variable} ${maquina.variable}`} suppressHydrationWarning>{/* extensões do navegador mexem nesta tag */}
      <body>
        <Topo />
        <main>{children}</main>
      </body>
    </html>
  );
}
