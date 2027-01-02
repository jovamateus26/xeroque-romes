'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api, ESTADOS, useDados, hora, fazer } from './componentes/base';
import { CamposFicha } from './componentes/ficha';
import { PrazoVencido } from './componentes/descarte';

export default function Casos() {
  const { dados, erro, recarregar } = useDados<any[]>('casos', 3000);
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const router = useRouter();
  const descartes = useDados<any[]>('descartes', 30_000);

  const enviar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setEnviando(true);
    const dadosForm = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    fazer(async () => router.push(`/casos/${(await api('casos', 'POST', dadosForm)).id}`), recarregar).finally(() => setEnviando(false));
  };

  return (
    <>
      <div className="linha">
        <h1>Casos</h1>
        <button className="primario fim" onClick={() => setAberto(!aberto)}>{aberto ? 'Fechar' : '+ Novo caso'}</button>
      </div>
      {(aberto || dados?.length === 0) && (
        <form className="lauda" onSubmit={enviar}>
          <h2>Novo caso</h2>
          <label>Título<input name="titulo" required /></label>
          <label>Afirmação a investigar<textarea name="alegacao" required /></label>
          <details>
            <summary>Links, texto e documentos que você já tem (opcional)</summary>
          <div className="grade">
            <label>Links (um por linha)<textarea name="links" /></label>
            <label>Texto colado (post, matéria, anotação)<textarea name="texto" /></label>
          </div>
          <label>Documentos (PDF, texto ou print)<input type="file" name="arquivos" multiple accept=".pdf,.txt,.md,.csv,image/png,image/jpeg,image/webp" /></label>
          </details>
          <details>
            <summary>Ficha do caso: perfil, finalidade e escopo (opcional)</summary>
            <CamposFicha />
          </details>
          <details>
            <summary>Ajustes da busca (opcional)</summary>
            <div className="grade">
              <label>Consultas (uma por linha; vazio = o código monta)<textarea name="consultas" /></label>
              <label>Termos que o filtro procura (inclua em inglês)<textarea name="termos" /></label>
              <label>Máximo de páginas na primeira rodada<input type="number" name="max_paginas" defaultValue={10} min={1} max={30} /></label>
              <label>Rodadas extras que a IA pode pedir<input type="number" name="max_rodadas" defaultValue={2} min={0} max={4} /></label>
            </div>
          </details>
          <p>
            <button className="primario" name="iniciar" value="sim" disabled={enviando}>Criar e investigar</button>
            <button name="iniciar" value="nao" disabled={enviando}>Só criar</button>
          </p>
        </form>
      )}
      {erro && <p className="erro">{erro}</p>}
      <div className="arquivo">
        {dados?.map((c) => (
          <article key={c.id} className="pasta">
            <div className="aba"><span>Nº {String(c.id).padStart(3, '0')}</span><time dateTime={c.criado_em}>{new Date(c.criado_em).toLocaleDateString('pt-BR')}</time></div>
            <div className="capa">
              <h2><Link href={`/casos/${c.id}`}>{c.titulo}</Link></h2>
              <p>{c.alegacao}</p>
              <PrazoVencido id={c.id} titulo={c.titulo} ficha={c.ficha} depois={() => { recarregar(); descartes.recarregar(); }} />
              <footer>
                <small>{c.pontos} pontos · {c.capturas} páginas{c.abertas ? ` · ${c.abertas} tarefa(s) em andamento` : ''}</small>
                <span className={`carimbo-estado ${c.estado}`}>{ESTADOS[c.estado] ?? c.estado}</span>
              </footer>
            </div>
          </article>
        ))}
      </div>
      {!!descartes.dados?.length && <details>
        <summary><small>{descartes.dados.length} caso(s) descartado(s)</small></summary>
        {descartes.dados.map((d) => <div key={d.id}><small>Caso nº {d.caso_id}, descartado em {hora(d.descartado_em)} (prazo {d.guardar_ate}): {d.paginas} página(s), {d.pontos} ponto(s){d.relatorios.length ? ` · SHA-256 dos relatórios: ${d.relatorios.join(', ')}` : ''}</small></div>)}
      </details>}
    </>
  );
}
