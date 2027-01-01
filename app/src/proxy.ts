import { NextResponse, type NextRequest } from 'next/server';

/** A senha é conferida na API. Aqui: só aceita pedidos feitos a este computador e, para alterar algo, vindos da própria página. */
export function proxy(req: NextRequest) {
  const host = req.headers.get('host') ?? '';
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) return new NextResponse('host não permitido', { status: 403 });
  const origem = req.headers.get('origin');
  if (req.method !== 'GET' && req.method !== 'HEAD' && origem && new URL(origem).host !== host)
    return new NextResponse('origem não permitida', { status: 403 });
  return NextResponse.next();
}
