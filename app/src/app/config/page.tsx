'use client';
import { useState } from 'react';
import { api, useDados, fazer } from '../componentes/base';

const PAPEIS: [string, string][] = [['entender', 'Entender o pedido, escolher o que abrir e reformular buscas'],
  ['julgar', 'Ler os trechos, montar as linhas e escrever a conclusão'], ['imagem', 'Ler imagens e prints']];

export default function Config() {
  const { dados, erro, recarregar } = useDados('config', 15000);
  if (!dados) return <p className={erro ? 'erro' : 'vazio'}>{erro || 'Carregando…'}</p>;
  return (
    <div className="lauda">
      <h1>Configurações</h1>
      <h2>Modelo por tarefa</h2>
      <details className="dica"><summary>Qual modelo escolher?</summary><small>Os modelos locais que cabem neste computador são fracos para escolher fontes e montar linhas: <b>granite4:350m</b> não serve, <b>qwen3.5:0.8b</b> erra muito e <b>qwen3.5:2b</b> funciona, mas é lento e lê pouco por vez. O Gemini gratuito dá resultado bem melhor (cerca de 6 a 8 chamadas por investigação): salve a sua chave abaixo.</small></details>
      {PAPEIS.map(([papel, nome]) =>
        <Papel key={papel} papel={papel} nome={nome} atual={dados.modelos.find((m: any) => m.papel === papel)} provedores={dados.provedores} recarregar={recarregar} />)}
      <details className="secao"><summary>Provedores e chaves de API</summary>
        <Provedores lista={dados.provedores} recarregar={recarregar} />
      </details>
      <details className="secao"><summary>Senha de acesso</summary>
      <form className="cartao" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; fazer(() => api('sessao/trocar', 'POST', Object.fromEntries(new FormData(f))), () => { f.reset(); alert('Senha trocada. As outras sessões foram encerradas.'); }); }}>
        <div className="grade">
          <label>Senha atual<input name="atual" type="password" required autoComplete="current-password" /></label>
          <label>Nova senha<input name="nova" type="password" required minLength={8} autoComplete="new-password" /></label>
        </div>
        <button>Trocar senha</button>
      </form>
      </details>
    </div>
  );
}

const AVISO_GEMINI = 'No plano gratuito, o Google usa o que você envia e as respostas para melhorar os produtos dele, e revisores humanos podem ler. Os termos pedem para não enviar dados pessoais, sensíveis ou confidenciais, e exigem 18 anos ou mais.';

const AVISO_NVIDIA = 'Chave gratuita de teste da NVIDIA (build.nvidia.com): feita para avaliação, com limite de chamadas por minuto, e o que você envia pode ser aproveitado. Confira os termos e não use com dados pessoais de um caso real.';

/** Aviso recolhido: abre no clique (e pelo teclado). */
const Dica = ({ texto }: { texto: string }) => <details className="dica"><summary>ⓘ Aviso de privacidade</summary><small className="erro">{texto}</small></details>;

function Papel({ papel, nome, atual, provedores, recarregar }: any) {
  const [prov, setProv] = useState<string>(String(atual?.provedor_id ?? provedores[0]?.id ?? ''));
  const [modelo, setModelo] = useState<string>(atual?.modelo ?? '');
  const [msg, setMsg] = useState<{ ok: boolean; mensagem: string }>();
  const escolhido = provedores.find((p: any) => String(p.id) === prov);
  // A chave entra na dependência: ao salvá-la, a lista é pedida de novo.
  const { dados: lista } = useDados(`provedores/${prov}/modelos?chave=${escolhido?.tem_chave ? 1 : 0}`, 120000);
  const sugerido: string | undefined = lista?.sugeridos?.[papel];
  const opcoes = [...(lista?.modelos ?? [])];
  if (modelo && lista && !opcoes.some((o: any) => o.id === modelo)) opcoes.unshift({ id: modelo, rotulo: `${modelo} (fora da lista)` });
  const trocar = (id: string) => {
    setProv(id); setMsg(undefined);
    setModelo(String(atual?.provedor_id) === id ? atual.modelo : '');
  };
  const valor = modelo || (opcoes.some((o: any) => o.id === sugerido) ? sugerido! : opcoes[0]?.id ?? '');
  const salvo = String(atual?.provedor_id) === prov && atual?.modelo === valor;
  return (
    <div className="cartao">
      <strong>{nome}</strong> {!salvo && lista && <small>(não salvo)</small>}
      <div className="linha">
        <select value={prov} onChange={(e) => trocar(e.target.value)}>{provedores.map((p: any) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
        {lista && !opcoes.length
          ? <input value={modelo} onChange={(e) => setModelo(e.target.value)} placeholder="nome do modelo" />
          : <select value={valor} onChange={(e) => setModelo(e.target.value)} disabled={!lista}>
              {!lista && <option>carregando modelos…</option>}
              {opcoes.map((o: any) => <option key={o.id} value={o.id}>{o.rotulo}{o.id === sugerido ? ' ★ sugerido' : ''}</option>)}
            </select>}
        <button className="primario" disabled={!valor} onClick={() => fazer(() => api('modelos', 'PUT', { papel, provedor_id: prov, modelo: valor }), () => { setMsg({ ok: true, mensagem: 'Salvo.' }); recarregar(); })}>Salvar</button>
        <button onClick={() => fazer(async () => setMsg(await api(`provedores/${prov}/testar`, 'POST', { modelo: valor })))}>Testar conexão</button>
        {msg && <span className={msg.ok ? '' : 'erro'}>{msg.mensagem}</span>}
      </div>
      {lista?.aviso && <small className="bloco">{lista.aviso}</small>}
      {escolhido?.tipo === 'gemini' && <Dica texto={AVISO_GEMINI} />}
      {escolhido?.url?.includes('integrate.api.nvidia.com') && <Dica texto={AVISO_NVIDIA} />}
    </div>
  );
}

/** Um formulário só: os campos mudam conforme o provedor escolhido. */
function Provedores({ lista, recarregar }: { lista: any[]; recarregar: () => void }) {
  const [sel, setSel] = useState<string>('');
  const escolhido = sel === 'novo' ? undefined : lista.find((p) => String(p.id) === sel) ?? lista[0];
  const valor = escolhido ? String(escolhido.id) : 'novo';
  return (<>
    <label>Provedor<select value={valor} onChange={(e) => setSel(e.target.value)}>
      {lista.map((p) => <option key={p.id} value={p.id}>{p.nome}{p.tem_chave ? ' (chave salva)' : p.tipo === 'ollama' ? ' (neste computador)' : ' (sem chave)'}</option>)}
      <option value="novo">+ Outro compatível com OpenAI</option>
    </select></label>
    <Provedor key={valor} p={escolhido} recarregar={recarregar} />
  </>);
}

function Provedor({ p, recarregar }: { p?: any; recarregar: () => void }) {
  const [msg, setMsg] = useState<{ ok: boolean; mensagem: string }>();
  const tipo: string = p?.tipo ?? 'openai';
  const enviar = (d: object, form?: HTMLFormElement) => fazer(() => api(p ? `provedores/${p.id}` : 'provedores', p ? 'PUT' : 'POST', d), () => {
    if (!p) form?.reset();
    else { const c = form?.elements.namedItem('chave') as HTMLInputElement | null; if (c) c.value = ''; }
    setMsg({ ok: true, mensagem: 'Salvo.' }); recarregar();
  });
  const salvar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    enviar({ tipo, ...Object.fromEntries(new FormData(e.currentTarget)) }, e.currentTarget);
  };
  const testarBotao = p && <button type="button" onClick={() => fazer(async () => setMsg(await api(`provedores/${p.id}/testar`, 'POST', {})))}>Testar conexão</button>;
  const recado = msg && <span className={msg.ok ? '' : 'erro'}> {msg.mensagem}</span>;
  return (
    <form className="cartao" onSubmit={salvar}>
      <strong>{p ? p.nome : 'Novo provedor'}</strong>
      {tipo === 'ollama' && <p><small>Roda neste computador, sem chave. A lista de modelos acima mostra os instalados.</small></p>}
      {tipo === 'gemini' && <>
        <Dica texto={AVISO_GEMINI} />
        <p><small>Só falta a chave, criada em <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer noopener">aistudio.google.com/apikey</a>. Depois de salvar, escolha “Gemini” nas tarefas acima. Ela fica só no servidor.</small></p>
        <label>Chave de API {p?.tem_chave ? '(salva; preencha só para trocar)' : ''}<input name="chave" type="password" autoComplete="off" required={!p?.tem_chave} /></label>
      </>}
      {p?.url?.includes('integrate.api.nvidia.com') && <p><small>Crie a chave em <a href="https://build.nvidia.com" target="_blank" rel="noreferrer noopener">build.nvidia.com</a>, salve aqui, escolha “NVIDIA” e um modelo nas tarefas acima e use “Testar conexão”.</small></p>}
      {p?.url?.includes('integrate.api.nvidia.com') && <Dica texto={AVISO_NVIDIA} />}
      {tipo === 'openai' && <div className="grade">
        <label>Nome<input name="nome" defaultValue={p?.nome} required /></label>
        <label>URL<input name="url" defaultValue={p?.url} required placeholder="https://…/v1" /></label>
        <label>Chave de API {p?.tem_chave ? '(salva; deixe vazio para manter)' : '(se o provedor pedir)'}<input name="chave" type="password" autoComplete="off" /></label>
      </div>}
      {tipo !== 'ollama' && <>
        <label>Chamadas por minuto (vazio = sem limite)
          <input name="por_minuto" type="number" min={1} max={1000} defaultValue={p ? p.por_minuto ?? '' : 30} /></label>
        <p><small>A fila espaça as chamadas para não passar disso. No plano gratuito, 30 deixa folga para um limite de 40. O limite real depende do modelo e da conta: confira no painel do provedor e baixe o número se aparecer erro 429.</small></p>
        <button className="primario">Salvar</button>
      </>}
      {testarBotao}
      {tipo === 'gemini' && p?.tem_chave && <button type="button" onClick={() => confirm('Apagar a chave salva?') && enviar({ apagar_chave: true })}>Apagar chave</button>}
      {tipo === 'openai' && p && <button type="button" onClick={() => confirm(`Remover o provedor ${p.nome}?`) && fazer(() => api(`provedores/${p.id}`, 'DELETE'), recarregar)}>Remover</button>}
      {recado}
    </form>
  );
}
