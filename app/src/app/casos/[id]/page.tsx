'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, useDados, fazer, Selo, hora, Link_, Menu, TabelaTarefas, type Tarefa } from '../../componentes/base';
import { Origem, NaoAbertas } from '../../componentes/linhas';
import { montarPontos, nomeDe } from '../../componentes/pontos';
import { Rede } from '../../componentes/rede';
import { Resumo } from '../../componentes/conclusao';
import { CamposFicha } from '../../componentes/ficha';
import { PrazoVencido } from '../../componentes/descarte';
import type { Perfil } from '../../../lib/ficha';
import { TIPOS, dataPorExtenso, linhaDoTempo } from '../../../lib/tempo';

const ETAPAS: Record<string, string> = { entender: 'entendendo o pedido', buscar: 'buscando', triar: 'escolhendo o que abrir', buscar2: 'buscando a origem', triar2: 'escolhendo o que abrir', ler: 'lendo as páginas', ler2: 'lendo as páginas', montar: 'montando os pontos', fim: 'trabalhando' };
/** Tecla, como ela aparece no menu e o painel que abre. */
const PRINCIPAIS: [string, string, string][] = [[' ', 'Espaço', 'Pistas'], ['c', 'C', 'Resumo'], ['l', 'L', 'Linha do tempo'], ['m', 'M', 'Material'], ['r', 'R', 'Relatório']];
const BASTIDORES: [string, string, string][] = [['f', 'F', 'Ficha'], ['e', 'E', 'Entendimento'], ['t', 'T', 'Tarefas'], ['d', 'D', 'Decisões'], ['F1', 'F1', 'Ajuda']];

export default function PaginaCaso() {
  const { id } = useParams<{ id: string }>();
  const rotas = useRouter();
  const [painel, setPainel] = useState<string | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [verDesc, setVerDesc] = useState(false);
  const [verPessoas, setVerPessoas] = useState(true);
  const [verOrgs, setVerOrgs] = useState(true);
  const [resumo, setResumo] = useState(() => typeof window === 'undefined' || localStorage.getItem('resumo') !== 'fechado');
  const [arrumado, setArrumado] = useState(0);
  const [antes, setAntes] = useState<object | null>(null); // posições de antes do arrumar, para desfazer
  const { dados, erro, recarregar } = useDados(`casos/${id}`, 2000);
  const { dados: perfis } = useDados<Perfil[]>('perfis', 30_000);

  const abrir = (nome: string) => {
    if (nome === 'Resumo') { setPainel(null); localStorage.setItem('resumo', resumo ? 'fechado' : 'aberto'); setResumo(!resumo); }
    else setPainel((p) => (p === nome ? null : nome));
  };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') { if (document.querySelector(':popover-open')) return; if (painel) setPainel(null); else setSel(null); return; }
      if ((e.target as HTMLElement).closest('input,textarea,select')) return;
      if (e.key === ' ' && (e.target as HTMLElement).closest('button,summary,a')) return; // espaço aciona o botão em foco
      const achou = [...PRINCIPAIS, ...BASTIDORES].find(([k]) => k === e.key || k === e.key.toLowerCase());
      if (achou) { e.preventDefault(); abrir(achou[2]); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  if (!dados) return <div className="quadro"><p className={erro ? 'erro' : 'vazio'} style={{ padding: 30 }}>{erro || 'Carregando…'}</p></div>;
  const { caso, agora } = dados;
  const acao = (a: string) => fazer(() => api(`casos/${id}/acao`, 'POST', { acao: a }), recarregar);
  const antigo = !caso.entendimento?.elementos && caso.estado === 'concluido';
  const item = ([, tecla, nome]: [string, string, string]) => <button key={nome} onClick={() => abrir(nome)}>{nome}<kbd>{tecla}</kbd></button>;
  const ocultas = dados.pessoas.filter((p: any) => p.oculta);
  const posicionar = (rota: string, corpo: object | undefined, depois: object | null) =>
    fazer(() => api(`casos/${id}/${rota}`, 'POST', corpo), async () => { await recarregar(); setArrumado((n) => n + 1); setAntes(depois); }); // remonta o quadro, sem as posições locais
  const arrumar = () => {
    const movidos = (l: any[]) => l.filter((x) => x.pos).map((x) => ({ id: x.id, ...x.pos }));
    return posicionar('arrumar', undefined, { pontos: movidos(dados.pontos), pessoas: movidos(dados.pessoas) });
  };
  const andando = caso.livre?.ligado || dados.ramos.some((r: any) => r.etapa !== 'fim');

  return (
    <div className={`quadro${resumo && dados.pontos.length ? ' com-resumo' : ''}`}>
      <Rede key={`${id}-${arrumado}`} id={id} dados={dados} recarregar={recarregar} sel={sel} setSel={setSel} verDesc={verDesc} verPessoas={verPessoas} verOrgs={verOrgs} organizar={arrumar} aoMexer={() => setAntes(null)} />
      {dados.pontos.length > 0 && (resumo
        ? <Resumo id={id} dados={dados} recarregar={recarregar} escolher={setSel} fechar={() => abrir('Resumo')} />
        : <button className="abre-resumo" onClick={() => abrir('Resumo')}>Resumo</button>)}
      <div className="topo-caso">
        <details>
          <summary className="titulo-caso">{caso.titulo}</summary>
          <div className="pergunta">{caso.entendimento?.pergunta ?? caso.alegacao}</div>
          <button className="elo" onClick={() => abrir('Ficha')}>{caso.ficha ? [perfis?.find((p) => p.id === caso.ficha.perfil)?.nome, caso.ficha.finalidade].filter(Boolean).join(' · ').slice(0, 90) || 'ficha do caso' : 'preencher a ficha do caso'}</button>
        </details>
        {(caso.estado !== 'concluido' || andando) && <div className="estado">
          {caso.estado === 'rodando' ? <><span className="ponto-vivo" /> {agora[0]?.descricao ?? ETAPAS[caso.etapa]}</> : caso.estado !== 'concluido' && caso.estado}
          {caso.estado === 'novo' && <button className="elo" onClick={() => acao('iniciar')}>investigar</button>}
          {caso.estado === 'rodando' && <button className="elo" onClick={() => acao('pausar')}>pausar</button>}
          {['pausado', 'cancelado'].includes(caso.estado) && <button className="elo" onClick={() => acao('retomar')}>retomar</button>}
          {andando && <button className="elo" onClick={() => fazer(() => api(`casos/${id}/livre`, 'POST', { parar: true }), recarregar)}>parar o aprofundamento</button>}
        </div>}
        <PrazoVencido id={id} titulo={caso.titulo} ficha={caso.ficha} depois={() => rotas.push('/')} />
        {caso.aviso && <div className="cartao perigo"><strong>A IA parou a investigação.</strong> {caso.aviso}<div><small>Confira a chave, a cota ou o crédito em Configurações e clique em retomar.</small></div></div>}
      </div>
      {antes && <div className="aviso-arrumar" role="status">Quadro organizado.
        <button onClick={() => posicionar('posicoes', antes, null)}>Desfazer</button><button onClick={() => setAntes(null)} aria-label="Fechar aviso">✕</button></div>}
      <Menu id="menu-caso">
        {PRINCIPAIS.map(item)}
        <details><summary>Quadro</summary>
          {dados.pessoas.some((p: any) => p.tipo === 'pessoa') && <button onClick={() => setVerPessoas(!verPessoas)}>{verPessoas ? 'Esconder' : 'Mostrar'} pessoas</button>}
          {dados.pessoas.some((p: any) => p.tipo === 'organizacao') && <button onClick={() => setVerOrgs(!verOrgs)}>{verOrgs ? 'Esconder' : 'Mostrar'} organizações</button>}
          {ocultas.length > 0 && <button onClick={() => fazer(() => Promise.all(ocultas.map((p: any) => api(`pessoas/${p.id}`, 'PATCH', { oculta: false }))), recarregar)}>Restaurar ocultos ({ocultas.length})</button>}
          <button onClick={() => setVerDesc(!verDesc)}>{verDesc ? 'Esconder' : 'Mostrar'} descartados</button>
          <button onClick={() => fazer(() => api(`casos/${id}/agrupar`, 'POST'), recarregar)}>Agrupar “A classificar” <small>1 chamada à IA</small></button>
          <button onClick={() => fazer(() => api(`casos/${id}/sugerir`, 'POST'), recarregar)}>Sugerir deduções <small>1 chamada à IA</small></button>
        </details>
        <details><summary>Bastidores e ajuda</summary>{BASTIDORES.map(item)}</details>
        <hr />
        <Link href="/">Todos os casos</Link>
      </Menu>
      {antigo && <div className="centro-quadro cartao">
        Este caso é de uma versão anterior e não tem pontos. O material continua guardado (☰, Material).
        <div><button onClick={() => confirm('A conclusão antiga deste caso será substituída (o material fica). Para guardá-lo como está, crie um caso novo com a mesma frase. Continuar?') && fazer(() => api(`casos/${id}/entendimento`, 'PUT', {}), recarregar)}>Investigar de novo, do jeito novo</button></div>
      </div>}
      {!antigo && !dados.pontos.length && <div className="centro-quadro vazio">{caso.estado === 'concluido' ? 'Nenhum ponto ligado à pergunta foi encontrado.' : 'Os pontos aparecem quando as páginas forem lidas.'}</div>}

      {painel && <aside className="gaveta">
        <div className="linha"><h2 style={{ margin: 0 }}>{painel}</h2><button className="fim" onClick={() => setPainel(null)}>Fechar</button></div>
        {painel === 'Pistas' && <>
          {(() => {
            const todos = montarPontos(dados).filter((p) => verDesc || (p.estado !== 'descartado' && !p.repete));
            const item = (p: (typeof todos)[number]) => <button key={p.id} className={`item-pista${p.ativo && !p.cortado ? '' : ' apagado'}`}
              onClick={() => { setPainel(null); setSel(p.id); if (p.oculto) fazer(() => api(`pontos/${p.id}`, 'PATCH', { revelar: true }), recarregar); }}>
              <strong>{p.tipo === 'deducao' ? '◉ ' : ''}{nomeDe(p)}</strong><small>{p.texto}</small></button>;
            return <>
              {todos.filter((l) => l.e_linha && (l.tipo !== 'linha' || l.membros.length)).map((l) => <div key={l.id}><h3>{nomeDe(l)}</h3>
                {l.tipo !== 'linha' && item(l)}{todos.filter((p) => !p.e_linha && p.tipo !== 'deducao' && p.linhaDe === l.id).map(item)}</div>)}
              {todos.some((p) => p.tipo === 'deducao') && <div><h3>Deduções</h3>{todos.filter((p) => p.tipo === 'deducao').map(item)}</div>}
            </>;
          })()}
          <Origem o={caso.origem} />
          <NaoAbertas fontes={dados.falharam} />
        </>}
        {painel === 'Linha do tempo' && (() => {
          const t = linhaDoTempo(montarPontos(dados).filter((p) => p.tipo !== 'deducao' && p.tipo !== 'linha' && p.estado !== 'descartado' && !p.repete));
          const item = (p: (typeof t.semData)[number]) => <button key={p.id} className={`item-pista${p.ativo && !p.cortado ? '' : ' apagado'}`}
            onClick={() => { setPainel(null); setSel(p.id); if (p.oculto) fazer(() => api(`pontos/${p.id}`, 'PATCH', { revelar: true }), recarregar); }}>
            <strong>{p.data_fato ? `${dataPorExtenso(p.data_fato)} · ` : ''}{TIPOS[p.categoria ?? '']?.[0]} {nomeDe(p)}</strong><small>{p.texto}</small></button>;
          return <>
            <p><small>Ordem da data do fato, não da publicação. Data sugerida pela IA aparece no cartão com o trecho: confira.</small></p>
            {!t.anos.length && <p className="vazio">Nenhum ponto com data. Preencha no cartão do ponto.</p>}
            {t.anos.map((a) => <div key={a.ano}><h3>{a.ano}</h3>{a.itens.map(item)}</div>)}
            {t.semData.length > 0 && <details><summary>{t.semData.length} sem data</summary>{t.semData.map(item)}</details>}
          </>;
        })()}
        {painel === 'Material' && <Material id={id} dados={dados} />}
        {painel === 'Tarefas' && <Tarefas id={id} />}
        {painel === 'Entendimento' && <Entendimento key={`${id}-${caso.versao}-${caso.entendimento ? 1 : 0}`} id={id} caso={caso} recarregar={recarregar} />}
        {painel === 'Decisões' && <Decisoes id={id} />}
        {painel === 'Relatório' && <Relatorios id={id} />}
        {painel === 'Ficha' && <form key={id} className="cartao" onSubmit={(e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.currentTarget)); fazer(() => api(`casos/${id}/ficha`, 'PUT', d), () => { recarregar(); setPainel(null); }); }}>
          <CamposFicha ficha={caso.ficha} />
          <button className="primario">Salvar ficha</button>
        </form>}
        {painel === 'Ajuda' && <Ajuda />}
      </aside>}
    </div>
  );
}

function Ajuda() {
  return (
      <ul>
        <li>No <b>centro</b> fica a pessoa, organização ou tema principal; os assuntos saem dela para os dois lados. Para trocar, abra o cartão de alguém e use <b>Colocar no centro</b>. O fio do centro só organiza: não diz que há ligação.</li>
        <li><b>Tamanho</b> e proximidade do centro mostram quanto material há (informações e fontes independentes), <b>não</b> se é verdade. O fio é mais grosso perto do centro.</li>
        <li><b>Clique</b> num papel para acender o caminho dele até o centro e o que se liga a ele. </li>
        <li>O quadro <b>se organiza sozinho</b> enquanto você não mexe. Ao arrastar algo, tudo fica guardado onde está e só o que for novo procura lugar, perto de onde nasceu. O botão <b>Organizar tudo</b> refaz as posições e volta ao automático; dá para desfazer.</li>
        <li>Cada pessoa ou organização tem <b>um fio só</b>, para o assunto em que mais aparece. Clique nela para acender todos os pontos em que está.</li>
        <li>O <b>resumo</b> fica ao lado do quadro; a tecla <b>C</b> abre e fecha.</li>
        <li>Tudo fica no botão <b>☰</b>. As letras ao lado de cada item são atalhos de teclado. <b>Esc</b> fecha o que estiver aberto.</li>
        <li><b>Post-it</b> é resumo da IA (azul: assunto). <b>Recorte de jornal</b> é notícia ou página; <b>pasta</b> é documento. <b>Polaroide</b> é pessoa; <b>cartão com faixa colorida</b> é organização (📺 imprensa, 🏛️ órgão público, 🏢 outras).</li>
        <li>Cada ponto tem um fio só, para de onde nasceu. <b>+N</b> abre o ramo; <b>−</b> fecha. Fechado continua contando.</li>
        <li><b>Desligar</b> um ponto tira do resumo ele e tudo o que nasceu dele.</li>
        <li>Arraste uma <b>informação sobre uma linha</b> para mudá-la de linha.</li>
        <li>Arraste <b>linha sobre linha</b>, ou informação sobre informação, para criar uma dedução (uma chamada à IA).</li>
        <li>Arraste para um lugar vazio para só mudar de posição: o ramo vai junto. Arraste o fundo para andar; a roda aproxima.</li>
        <li>Clique num fio de dedução para desfazer a ligação. Clique num ponto para ver o cartão.</li>
        <li>No cartão: criar linha de investigação, aprofundar (só ali há busca nova), desligar.</li>
        <li><b>Selo ✓ verde</b> no fio: confirmado (nota A1, A2, B1 ou B2). <b>Sem selo</b>: não confirmado. Dê as notas no cartão do ponto. O fio de um assunto ou dedução só ganha o selo se tudo o que o sustenta for confirmado.</li>
        <li>Ficha branca: dedução sua. Lilás: dedução sugerida. Papel escurecido: desligado. A cor do fio indica o assunto.</li>
      </ul>
  );
}

function Material({ id, dados }: { id: string; dados: any }) {
  const { dados: m, recarregar } = useDados(`casos/${id}/coletado`, 4000);
  const [captura, setCaptura] = useState<any>();
  const abrir = (cid: number) => fazer(async () => setCaptura(captura?.id === cid ? undefined : await api(`capturas/${cid}`)));
  const adicionar = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    fazer(() => api(`casos/${id}/material`, 'POST', new FormData(form)), () => { form.reset(); recarregar(); });
  };
  if (!m) return <p className="vazio">Carregando…</p>;
  const lidas = m.fontes.filter((f: any) => f.estado !== 'nova');
  const naoLidas = m.fontes.filter((f: any) => f.estado === 'nova');
  return (
    <>
      <details className="cartao">
        <summary>Adicionar material (links, texto colado ou documentos)</summary>
        <form onSubmit={adicionar}>
          <label>Links (um por linha)<textarea name="links" /></label>
          <label>Texto colado<textarea name="texto" /></label>
          <label>Documentos<input type="file" name="arquivos" multiple accept=".pdf,.txt,.md,.csv,image/png,image/jpeg,image/webp" /></label>
          <button className="primario">Adicionar</button>
        </form>
      </details>
      {dados.material.length > 0 && <div className="cartao"><strong>Seu material inicial</strong>
        {dados.material.map((x: any) => <div key={x.id}><Selo tipo={x.tipo} /> {x.url ? <Link_ url={x.url} /> : x.nome}</div>)}</div>}

      <h2>Fontes lidas ({lidas.length})</h2>
      {lidas.map((f: any) => {
        const trechos = m.trechos.filter((t: any) => t.captura_id === f.captura_id);
        return (
          <div key={f.id} className="cartao">
            <div className="linha"><Selo tipo={f.estado} /><strong>{f.titulo || f.url}</strong></div>
            <Link_ url={f.url} />
            <div><small>
              {f.consulta ? `achada na busca “${f.consulta}”` : 'material seu'}
              {f.captura_id ? ` · capturada ${hora(f.capturado_em)} com ${f.ferramenta} · ${f.caracteres} caracteres · hash ${f.hash.slice(0, 12)}` : ''}
              {f.autor ? ` · autor da página: ${f.autor}` : ''}{f.publicado_em ? ` · publicada ${String(f.publicado_em).slice(0, 10)}` : ''}
            </small></div>
            {f.motivo && <small className="erro">{f.motivo}</small>}
            {f.captura_id && <button onClick={() => abrir(f.captura_id)}>{captura?.id === f.captura_id ? 'Fechar texto' : 'Ver texto capturado'}</button>}
            {captura && captura.id === f.captura_id && <pre>{captura.texto}</pre>}
            {trechos.length > 0 && <details>
              <summary>{trechos.length} trecho(s) que passaram na peneira</summary>
              {trechos.map((t: any) => (
                <div key={t.id} className="cartao">
                  <div className="linha"><Selo tipo={t.estado === 'nao_analisado' ? 'pausado' : 'sugerida'}>
                    {t.estado === 'analisado' ? 'lido pela IA' : t.estado === 'filtrado' ? 'aguardando a IA' : 'não enviado à IA'}</Selo>
                    <small>{t.motivos.join(' · ')}</small></div>
                  <pre>{t.texto}</pre>
                </div>
              ))}
            </details>}
          </div>
        );
      })}
      {naoLidas.length > 0 && <details className="cartao">
        <summary>{naoLidas.length} resultados de busca ainda não lidos</summary>
        {naoLidas.map((f: any) => <div key={f.id}>{f.titulo} <br /><Link_ url={f.url} /></div>)}
      </details>}
    </>
  );
}

const CAMPOS: [string, string, 'texto' | 'lista'][] = [
  ['pergunta', 'Pergunta a responder', 'texto'], ['afirmacao', 'Afirmação que as fontes vão confirmar ou contestar', 'texto'],
  ['o_que', 'O quê', 'texto'], ['quem', 'Quem (um por linha)', 'lista'], ['onde', 'Onde', 'texto'], ['quando', 'Quando', 'texto'],
  ['incerto', 'O que é incerto', 'lista'], ['idiomas', 'Idiomas prováveis', 'lista'],
  ['elementos', 'Elementos centrais (um por linha; sinônimos separados por |)', 'lista'], ['consultas', 'Buscas', 'lista'],
];

function Entendimento({ id, caso, recarregar }: { id: string; caso: any; recarregar: () => void }) {
  const e = caso.entendimento;
  const salvar = (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const d = Object.fromEntries(new FormData(ev.currentTarget));
    fazer(() => api(`casos/${id}/entendimento`, 'PUT', d), recarregar);
  };
  if (!e && caso.estado !== 'concluido') return <p className="vazio">O entendimento aparece aqui em instantes, antes das buscas.</p>;
  return (
    <form className="cartao" onSubmit={salvar}>
      <p><small>{!e ? 'Caso antigo, sem entendimento. Preencha o que quiser e investigue de novo.'
        : e.origem === 'voce' ? 'Corrigido por você.' : e.origem === 'ia' ? 'Montado pela IA e peneirado pelo código. Corrija o que estiver errado; não é preciso aprovar.'
        : 'Montado só pelo código (a IA falhou).'}</small></p>
      <div className="grade">
        {CAMPOS.map(([k, nome, tipo]) => (
          <label key={k}>{nome}<textarea name={k} defaultValue={k === 'elementos' ? (e?.elementos ?? []).map((x: any) => x.termos.join(' | ')).join('\n') : tipo === 'lista' ? (e?.[k] ?? []).join('\n') : e?.[k] ?? (k === 'afirmacao' ? caso.alegacao : '')} /></label>
        ))}
      </div>
      <button className="primario">Salvar e investigar de novo</button>
    </form>
  );
}

function Tarefas({ id }: { id: string }) {
  const { dados, recarregar } = useDados<Tarefa[]>(`tarefas?caso=${id}`, 1500);
  return dados ? <TabelaTarefas tarefas={dados} recarregar={recarregar} /> : <p className="vazio">Carregando…</p>;
}

function Decisoes({ id }: { id: string }) {
  const { dados } = useDados<any[]>(`casos/${id}/decisoes`, 3000);
  if (!dados) return <p className="vazio">Carregando…</p>;
  return (
    <>
      <p><small>Tudo o que a IA, o código e você decidiram, do mais novo para o mais antigo.</small></p>
      {dados.map((d) => (
        <div key={d.id} className="cartao">
          <div className="linha">
            <Selo tipo={d.quem === 'ia' ? 'ia' : d.quem === 'voce' ? 'confirmada' : 'rede'}>{d.quem === 'ia' ? 'IA' : d.quem === 'voce' ? 'você' : 'código'}</Selo>
            <strong>{d.acao}</strong>
            {d.modelo && <small>{d.modelo}</small>}
            <small className="fim">{d.do_cache ? 'resposta guardada' : d.ms ? `${(d.ms / 1000).toFixed(1)} s · ` : ''} {hora(d.criado_em)}</small>
          </div>
          {d.motivo && <small className="bloco">{d.motivo}</small>}
          {(d.entrada || d.saida) && <details><summary>o que entrou e o que saiu</summary>
            {d.entrada && <pre>{d.entrada.pedido ?? JSON.stringify(d.entrada, null, 2)}</pre>}
            {d.saida && <pre>{JSON.stringify(d.saida, null, 2)}</pre>}
          </details>}
        </div>
      ))}
    </>
  );
}

function Relatorios({ id }: { id: string }) {
  const { dados, erro, recarregar } = useDados(`casos/${id}/relatorios`, 30000);
  return (<>
    <p><small>Um arquivo HTML com o que está no caso agora (para PDF: abra e mande imprimir). Notas, ficha e relações entram como estão, então revise antes. Ele tem nomes e dados de pessoas: cuide de quem recebe.</small></p>
    <p><button className="primario" onClick={() => fazer(() => api(`casos/${id}/relatorios`, 'POST'), recarregar)}>Gerar relatório</button></p>
    {erro && <p className="erro">{erro}</p>}
    {dados?.map((r: any) => <div key={r.id} className="cartao">
      <a href={`/api/relatorios/${r.id}`} download>Baixar relatório de {new Date(r.criado_em).toLocaleString('pt-BR')}</a>
      <br /><a href={`/api/relatorios/${r.id}/pacote`} download>Baixar pacote com os originais (.zip)</a>
      <p><small>SHA-256: <code style={{ wordBreak: 'break-all' }}>{r.sha256}</code></small></p>
    </div>)}
    {dados && dados.length > 0 && <p><small>Para conferir um arquivo: <code>sha256sum nome-do-arquivo.html</code> deve dar o mesmo código.</small></p>}
  </>);
}
