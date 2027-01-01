/** Criptografia das chaves de API no banco (AES-256-GCM). A chave mestra fica num arquivo fora do banco:
 *  uma cópia do banco, sozinha, não revela nada. Perdeu o arquivo, é só salvar as chaves de API de novo. */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { linkSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const arquivo = () => process.env.SEGREDO_ARQUIVO || join(process.cwd(), '.segredo', 'chave');

function mestra(): Buffer {
  const alvo = arquivo();
  try { return readFileSync(alvo); } catch (e: any) { if (e.code !== 'ENOENT') throw e; }
  // App e trabalhador podem chegar juntos: o link é atômico e só o primeiro vale.
  mkdirSync(dirname(alvo), { recursive: true, mode: 0o700 });
  const tmp = `${alvo}.${process.pid}`;
  writeFileSync(tmp, randomBytes(32), { mode: 0o600 });
  try { linkSync(tmp, alvo); } catch (e: any) { if (e.code !== 'EEXIST') throw e; } finally { rmSync(tmp); }
  return readFileSync(alvo);
}

export function cifrar(texto: string) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', mestra(), iv);
  const dados = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return `v1:${Buffer.concat([iv, c.getAuthTag(), dados]).toString('base64')}`;
}

/** Aceita também o que foi salvo antes, sem criptografia. */
export function decifrar(guardado: string) {
  if (!guardado.startsWith('v1:')) return guardado;
  const b = Buffer.from(guardado.slice(3), 'base64');
  const d = createDecipheriv('aes-256-gcm', mestra(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(12, 28));
  try { return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'); }
  catch { throw new Error('Não consegui abrir a chave de API salva (o arquivo do segredo mudou). Salve a chave de novo em Configurações.'); }
}
