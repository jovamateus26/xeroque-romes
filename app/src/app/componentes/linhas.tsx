'use client';
import { Link_ } from './base';

export function Origem({ o }: { o: any }) {
  if (!o) return null;
  return (
    <div className="cartao">
      <strong>Origem</strong>
      {(o.quem || o.onde || o.quando) && <div>{[o.quem && `Quem: ${o.quem}`, o.onde && `Onde: ${o.onde}`, o.quando && `Quando: ${o.quando}`].filter(Boolean).join(' · ')}
        <small> (segundo os resultados de busca; confira)</small></div>}
      {o.texto && <blockquote>“{o.texto}”</blockquote>}
      {o.original_lida === false && <div className="erro">A publicação original não foi lida (rede social ou vídeo): o que há vem de quem a repetiu.</div>}
      {o.primeira && <div>Página datada mais antiga que li com a fala ({o.primeira.quando}): <Link_ url={o.primeira.url} /></div>}
      {o.repetem?.length > 0 && <details><summary>quem só repetiu quem</summary>{o.repetem.map((x: string) => <div key={x}>{x}</div>)}</details>}
    </div>
  );
}

export function NaoAbertas({ fontes }: { fontes: any[] }) {
  if (!fontes.length) return null;
  return (
    <details className="cartao aviso">
      <summary>{fontes.length} página(s) que não abri (vale o título; cole o texto em “Material” se for importante)</summary>
      {fontes.map((f) => <div key={f.id}>{f.titulo}<br /><Link_ url={f.url} /> <small>— {f.motivo}</small></div>)}
    </details>
  );
}
