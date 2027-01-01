/** Senha única do app e sessões por cookie. */
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const derivar = (senha: string, sal: Buffer) => new Promise<Buffer>((ok, falha) =>
  scrypt(senha.normalize('NFKC'), sal, 32, (e, k) => (e ? falha(e) : ok(k))));

export const senhaServe = (s: unknown): s is string => typeof s === 'string' && s.length >= 8 && s.length <= 200;

export async function resumir(senha: string) {
  const sal = randomBytes(16);
  return `${sal.toString('hex')}:${(await derivar(senha, sal)).toString('hex')}`;
}

export async function confere(senha: unknown, resumo: string) {
  const [sal, k] = resumo.split(':');
  return typeof senha === 'string' && senha.length <= 200 && timingSafeEqual(await derivar(senha, Buffer.from(sal, 'hex')), Buffer.from(k, 'hex'));
}

export const COOKIE = 'xr_sessao';
export const DIAS = 7;
export const novoToken = () => randomBytes(32).toString('hex');
/** No banco fica só o resumo do token: quem ler o banco não entra com ele. */
export const resumoToken = (t: string) => createHash('sha256').update(t).digest('hex');
export const lerCookie = (cabecalho: string | null) => new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})`).exec(cabecalho ?? '')?.[1];
export const cookie = (token: string, segundos = DIAS * 86400) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${segundos}`;

// Depois de 5 erros, espera: 30 s que dobram. Fica na memória do app.
let erros = 0, ate = 0;
export const bloqueadoPor = () => Math.max(0, Math.ceil((ate - Date.now()) / 1000));
export function contarErro() { if (++erros >= 5) ate = Date.now() + Math.min(900, 30 * 2 ** (erros - 5)) * 1000; }
export function zerarErros() { erros = 0; ate = 0; }
