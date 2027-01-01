/** Print da página de uma captura, com data e SHA-256 próprios. */
import { q, um } from './db';
import { fotografar } from './captura';
import { sha256 } from './relatorio';

export async function guardarPrint(capturaId: number) {
  const x = await um('select url_final,ferramenta from capturas where id=$1 and print is null', [capturaId]);
  // Só página da web: PDF e texto puro já são o próprio original.
  if (!x || !x.ferramenta.includes('readability')) return;
  const imagem = await fotografar(x.url_final);
  await q('update capturas set print=$2, print_hash=$3, print_em=now() where id=$1 and print is null', [capturaId, imagem, sha256(imagem)]);
}
