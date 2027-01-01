/** O que o app sabe sobre cada provedor conhecido, e a lista de modelos de cada um. */
import { decifrar } from './segredo';
export const URL_GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai';
export const urlOllama = () => process.env.OLLAMA_URL || 'http://ollama:11434';

// Modelos de texto com plano gratuito. Conferido na documentação oficial (preços e modelos) em 28/12/2026.
// Com a chave salva, a lista passa a vir da API do Google.
export const GEMINI_GRATIS: Record<string, string> = {
  'gemini-3.5-flash-lite': 'rápido e econômico, feito para muitas chamadas',
  'gemini-3.1-flash-lite': 'econômico, lê imagens',
  'gemini-3.6-flash': 'maior',
  'gemini-3.8-flash': 'maior',
  'gemini-helium': 'Gemini 4',
  'gemini-4-hydrogen': 'Gemini 4',
  'gemini-3-flash-preview': 'prévia antiga',
};

export type Modelo = { id: string; rotulo: string };
export type Lista = { modelos: Modelo[]; origem: 'api' | 'lista' | 'erro'; aviso?: string; sugeridos: Record<string, string> };
type P = { tipo: string; url: string; chave: string | null };

const SUGERIDOS: Record<string, Record<string, string>> = {
  gemini: { entender: 'gemini-3.5-flash-lite', julgar: 'gemini-3.5-flash-lite', decidir: 'gemini-3.5-flash-lite', resumir: 'gemini-3.5-flash-lite', imagem: 'gemini-3.1-flash-lite' },
  ollama: { entender: 'qwen3.5:2b', julgar: 'qwen3.5:2b', decidir: 'granite4:350m', resumir: 'granite4:350m', imagem: 'qwen3.5:0.8b' },
  openai: {},
};

const rotuloGemini = (id: string) => `${id} (${GEMINI_GRATIS[id] ?? 'gratuidade não confirmada'})`;
const listaFixa = () => Object.keys(GEMINI_GRATIS).map((id) => ({ id, rotulo: rotuloGemini(id) }));

export async function listarModelos(p: P): Promise<Lista> {
  const sugeridos = SUGERIDOS[p.tipo] ?? {};
  const base = p.url.replace(/\/+$/, '');
  if (p.tipo === 'gemini' && !p.chave) return { modelos: listaFixa(), origem: 'lista', sugeridos, aviso: 'Lista inicial. Salve a chave para ver a lista da sua conta.' };
  try {
    const r = await fetch(`${base}${p.tipo === 'ollama' ? '/api/tags' : '/models'}`, {
      headers: p.chave ? { authorization: `Bearer ${decifrar(p.chave)}` } : {}, signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json();
    let ids: string[] = p.tipo === 'ollama' ? (j.models ?? []).map((m: any) => m.name) : (j.data ?? []).map((m: any) => String(m.id).replace(/^models\//, ''));
    if (/integrate\.api\.nvidia\.com/.test(base)) ids = ids.filter((id) => !/embed|guard|retriever|rerank|parse|ocr|safety|reward/.test(id));
    if (p.tipo !== 'gemini') return { modelos: ids.sort().map((id) => ({ id, rotulo: id })), origem: 'api', sugeridos };
    // Só modelos de texto; os gratuitos conhecidos vêm primeiro.
    ids = ids.filter((id) => /^(gemini|gemma)/.test(id) && !/tts|image|audio|live|embed|transcribe|robotics|omni|translate|computer-use/.test(id));
    const ordem = Object.keys(GEMINI_GRATIS);
    ids.sort((a, b) => (ordem.indexOf(a) + 1 || 99) - (ordem.indexOf(b) + 1 || 99) || a.localeCompare(b));
    return { modelos: ids.map((id) => ({ id, rotulo: rotuloGemini(id) })), origem: 'api', sugeridos };
  } catch (e: any) {
    const motivo = e.cause?.message ?? e.message;
    return { modelos: p.tipo === 'gemini' ? listaFixa() : [], origem: 'erro', sugeridos, aviso: `Não consegui listar os modelos (${motivo}).` };
  }
}
