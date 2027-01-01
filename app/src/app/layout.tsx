import './globals.css';
import { Topo } from './componentes/topo';

export const metadata = { title: 'Xeróque Romes', icons: { icon: 'data:,' } };

export default function Raiz({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>{/* extensões do navegador mexem nesta tag */}
      <body>
        <Topo />
        <main>{children}</main>
      </body>
    </html>
  );
}
