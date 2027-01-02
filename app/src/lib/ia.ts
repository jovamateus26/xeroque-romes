import { createHash } from 'node:crypto';
import { q, um, decidiu } from './db';
import { esperarVez, dormir } from './limite';
import { decifrar } from './segredo';

export type Papel = 'entender' | 'julgar' | 'decidir' | 'resumir' | 'imagem';
export type Provedor = { id: number; nome: string; tipo: 'ollama' | 'gemini' | 'openai'; url: string; chave: string | null };

/** Chave, cota, modelo ou crédito: repetir não adianta; a tela precisa avisar. */
export class ErroProvedor extends Error {}

export async function modeloDe(papel: Papel): Promise<{ provedor: Provedor; modelo: string }> {
  const r = await um(`select m.modelo, p.* from modelos_tarefa m join provedores p on p.id=m.provedor_id where papel=$1`, [papel]);
  if (!r) throw new Error(`Nenhum modelo configurado para "${papel}". Ajuste em Configurações.`);
  const { modelo, ...provedor } = r;
  return { modelo, provedor };
}

const base = (p: Provedor) => p.url.replace(/\/+$/, '');
const cabecalhos = (p: Provedor) => ({
  'content-type': 'application/json', ...(p.chave ? { authorization: `Bearer ${decifrar(p.chave)}` } : {}),
});

/** O plano gratuito limita chamadas por minuto: espera o que o provedor pedir e tenta de novo. */
async function comEspera(provedorId: number, pedir: () => Promise<Response>, sinal: AbortSignal) {
  for (let i = 1; ; i++) {
    await esperarVez(provedorId, sinal);
    const r = await pedir();
    if (r.status !== 429 || i > 3) return r;
    const s = Math.min(90, Number(r.headers.get('retry-after')) || 20 * i);
    await dormir(s * 1000, sinal);
  }
}

async function chamar(p: Provedor, modelo: string, o: Pedido, temperatura: number): Promise<string> {
  const sinal = AbortSignal.any([AbortSignal.timeout(600_000), ...(o.sinal ? [o.sinal] : [])]);
  if (p.tipo === 'ollama') {
    const r = await fetch(`${base(p)}/api/chat`, {
      method: 'POST', headers: cabecalhos(p), signal: sinal,
      body: JSON.stringify({
        model: modelo, stream: false, think: false, format: o.esquema,
        options: { num_ctx: 4096, temperature: temperatura, num_predict: o.maxTokens ?? 400 },
        messages: [{ role: 'system', content: o.sistema },
          { role: 'user', content: o.usuario, ...(o.imagem ? { images: [o.imagem.toString('base64')] } : {}) }],
      }),
    });
    if (!r.ok) throw erroHttp('Ollama', r.status, await r.text());
    return (await r.json()).message.content;
  }
  const conteudo = o.imagem
    ? [{ type: 'text', text: o.usuario },
       { type: 'image_url', image_url: { url: `data:${o.mime ?? 'image/png'};base64,${o.imagem.toString('base64')}` } }]
    : o.usuario;
  const pedir = (comFormato: boolean, comTeto = true) => comEspera(p.id, () => fetch(`${base(p)}/chat/completions`, {
    method: 'POST', headers: cabecalhos(p), signal: sinal,
    body: JSON.stringify({
      model: modelo, temperature: temperatura,
      // Nos genéricos o limite padrão pode ser curto e cortar o JSON no meio.
      ...(p.tipo === 'openai' && comTeto ? { max_tokens: Math.max((o.maxTokens ?? 400) * 2, 2048) } : {}),
      ...(comFormato ? { response_format: { type: 'json_schema', json_schema: { name: 'resposta', schema: o.esquema } } } : {}),
      messages: [{ role: 'system', content: comFormato ? o.sistema : `${o.sistema}\nResponda somente com um JSON que siga este esquema: ${JSON.stringify(o.esquema)}` },
        { role: 'user', content: conteudo }],
    }),
  }), sinal);
  let r = await pedir(true);
  // Nem todo modelo aceita o formato com esquema: aí o esquema vai escrito no pedido.
  if (p.tipo === 'openai' && (r.status === 400 || r.status === 422)) r = await pedir(false);
  // Alguns recusam o teto pedido: vai sem ele, no limite do próprio modelo.
  if (p.tipo === 'openai' && (r.status === 400 || r.status === 422)) r = await pedir(false, false);
  if (!r.ok) throw erroHttp(p.nome, r.status, await r.text());
  return (await r.json()).choices[0].message.content;
}

/** Tira cercas, raciocínio e conversa em volta do JSON. */
export function lerJson(texto: string) {
  const t = String(texto).replace(/<think>[\s\S]*?<\/think>/g, '');
  return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
}

function erroHttp(nome: string, status: number, corpo: string) {
  const msg = /"message"\s*:\s*"([^"]+)"/.exec(corpo)?.[1] ?? corpo.slice(0, 200);
  const texto = `${nome} respondeu HTTP ${status}: ${msg.slice(0, 300)}`;
  return [401, 402, 403, 404, 429].includes(status) ? new ErroProvedor(texto) : new Error(texto);
}

export type Pedido = {
  papel: Papel; acao: string; casoId: number; tarefaId: number; sistema: string; usuario: string;
  esquema: object; maxTokens?: number; imagem?: Buffer; mime?: string; sinal?: AbortSignal;
};

/** Pergunta curta com resposta em JSON. Guarda a resposta para não repetir a mesma chamada. */
export async function perguntar<T>(o: Pedido): Promise<T> {
  const { provedor, modelo } = await modeloDe(o.papel);
  const hash = createHash('sha256').update(JSON.stringify([provedor.tipo, base(provedor), modelo, o.sistema, o.usuario, o.esquema]))
    .update(o.imagem ?? '').digest('hex');
  const entrada = { sistema: o.sistema, pedido: o.usuario };
  const nomeModelo = `${modelo} (${provedor.nome})`;
  const guardada = await um('select resposta from cache_ia where hash=$1', [hash]);
  if (guardada) {
    await decidiu({ casoId: o.casoId, tarefaId: o.tarefaId, quem: 'ia', acao: o.acao, modelo: nomeModelo,
      entrada, saida: guardada.resposta, ms: 0, doCache: true });
    return guardada.resposta as T;
  }
  const inicio = Date.now();
  let ultimo = '';
  for (const temperatura of [0, 0.4]) {
    try {
      const texto = await chamar(provedor, modelo, o, temperatura);
      ultimo = texto;
      const dados = lerJson(texto);
      await q('insert into cache_ia (hash,modelo,resposta,caso_id) values ($1,$2,$3,$4) on conflict do nothing',
        [hash, modelo, JSON.stringify(dados), o.casoId]);
      await decidiu({ casoId: o.casoId, tarefaId: o.tarefaId, quem: 'ia', acao: o.acao, modelo: nomeModelo,
        entrada, saida: dados, ms: Date.now() - inicio });
      return dados as T;
    } catch (e: any) {
      if (o.sinal?.aborted) throw e;
      if (temperatura > 0 || e instanceof ErroProvedor) {
        await decidiu({ casoId: o.casoId, tarefaId: o.tarefaId, quem: 'ia', acao: o.acao, modelo: nomeModelo,
          motivo: `falhou: ${e.message}`.slice(0, 300), entrada, saida: { texto: ultimo.slice(0, 1000) }, ms: Date.now() - inicio });
        if (e instanceof ErroProvedor) throw e;
        throw new Error(`IA não respondeu no formato esperado: ${e.message}`.slice(0, 300));
      }
    }
  }
  throw new Error('inalcançável');
}

export async function testar(p: Provedor, modelo: string): Promise<{ ok: boolean; mensagem: string }> {
  if (p.tipo === 'gemini' && !p.chave) return { ok: false, mensagem: 'Falta a chave do Gemini.' };
  try {
    const sinal = AbortSignal.timeout(15_000);
    const r = await fetch(`${base(p)}${p.tipo === 'ollama' ? '/api/tags' : '/models'}`, { headers: cabecalhos(p), signal: sinal });
    if (!r.ok) return { ok: false, mensagem: `HTTP ${r.status}: ${(await r.text()).slice(0, 150)}` };
    const j = await r.json();
    const nomes: string[] = p.tipo === 'ollama'
      ? (j.models ?? []).map((m: any) => m.name) : (j.data ?? []).map((m: any) => String(m.id));
    const tem = !modelo || nomes.some((n) => n === modelo || n === `${modelo}:latest` || n === `models/${modelo}`);
    // Listar modelos funciona até sem crédito: nos provedores de nuvem, pede uma resposta de verdade.
    if (tem && modelo && p.tipo !== 'ollama')
      await chamar(p, modelo, { papel: 'julgar', acao: 'teste', casoId: 0, tarefaId: 0, sistema: 'Responda em JSON.', usuario: 'Diga ok.',
        esquema: { type: 'object', required: ['ok'], properties: { ok: { type: 'boolean' } } } }, 0);
    return { ok: tem, mensagem: tem
      ? `Conectado${modelo ? `; modelo ${modelo} disponível` : ''}.`
      : `Conectado, mas não achei o modelo ${modelo}. Disponíveis: ${nomes.slice(0, 12).join(', ') || 'nenhum'}` };
  } catch (e: any) {
    return { ok: false, mensagem: e instanceof ErroProvedor ? e.message : `Sem conexão: ${e.cause?.message ?? e.message}` };
  }
}
