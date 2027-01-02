/** Relatório do caso em um arquivo HTML só (ESTUDO-INVESTIGACAO.md, seção 8, "Modelo de relatório"). Só código: a IA não escreve nada aqui. */
import { createHash } from 'node:crypto';
import { FONTE, CONTEUDO, checar, confirmado } from './checagem';
import { CAMPOS_FICHA } from './ficha';
import { usados } from './linhas';
import { TIPOS, dataPorExtenso, linhaDoTempo } from './tempo';
import { RELACOES, VINCULOS } from './relacoes';
import { chaveNome } from './pessoas';

export const sha256 = (dado: string | Uint8Array) => createHash('sha256').update(dado).digest('hex');

const esc = (v: unknown) => String(v ?? '').replace(/\0/g, '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const quando = (d: unknown) => (d ? `${new Date(d as string).toISOString().slice(0, 19).replace('T', ' ')} UTC` : '');
const endereco = (u: string) => (/^https?:\/\//i.test(u) ? `<a href="${esc(u)}" rel="noreferrer noopener">${esc(u)}</a>` : esc(u));

export type Dados = {
  caso: any; pontos: any[]; apoios: any[]; relacoes: any[]; vinculos?: any[]; pessoas: { id?: number; tipo?: string; nome: string; apelidos?: string[] }[];
  capturas: any[]; falharam: any[]; perfil?: { nome: string; aviso: string }; modelos: string[]; geradoEm: Date;
};

export function montarRelatorio(d: Dados) {
  const { caso } = d, ficha = caso.ficha ?? {}, ent = caso.entendimento ?? {};
  const porId = new Map(d.pontos.map((p) => [p.id, p]));
  const conta = new Set(usados(d.pontos).map((p) => p.id));
  const anexo = new Map(d.capturas.map((c, i) => [c.id as number, i + 1]));
  const vivos = d.pontos.filter((p) => p.tipo !== 'linha' && p.estado !== 'descartado');
  const nome = (id: number) => `#${id}${porId.get(id)?.titulo ? ` ${porId.get(id).titulo}` : ''}`;
  const seusApoios = (id: number) => d.apoios.filter((a) => a.ponto_id === id);
  const refs = (id: number) => [...new Set(seusApoios(id).map((a) => anexo.get(a.captura_id)).filter(Boolean))].map((n) => `<a href="#a${n}">[A${n}]</a>`).join(' ');
  const pessoa = (x: Dados['pessoas'][number]) => {
    const ditos = vivos.filter((p) => p.quem && x.apelidos?.includes(chaveNome(p.quem)));
    return esc(x.nome) + (ditos.length ? lista(ditos.map((p) => `${p.citacao ? `“${esc(p.citacao)}”` : esc(p.texto)}${p.data_fato ? ` (${dataPorExtenso(p.data_fato)})` : ''} ${esc(nome(p.id))} ${refs(p.id)}`)) : '');
  };
  const gente = new Map(d.pessoas.map((p) => [p.id, p.nome]));
  const ligacoes = (d.vinculos ?? []).filter((v) => gente.has(v.de) && gente.has(v.para) && vivos.some((p) => p.id === v.ponto_id))
    .map((v) => `${esc(gente.get(v.de))} <b>${esc(VINCULOS[v.tipo] ?? v.tipo)}</b> ${esc(gente.get(v.para))} — fonte: ${esc(nome(v.ponto_id))} ${refs(v.ponto_id)} · ${confirmado(v.ponto_id, d.pontos, conta) ? 'confirmada' : 'não confirmada'}`);
  const secao = (titulo: string, corpo: string) => `<h2>${titulo}</h2>${corpo || '<p class="v">Nada registrado.</p>'}`;
  const lista = (itens: string[]) => (itens.length ? `<ul>${itens.map((i) => `<li>${i}</li>`).join('')}</ul>` : '');

  const ponto = (p: any) => {
    const apoios = seusApoios(p.id), deducao = p.tipo === 'deducao';
    const marcas = [
      confirmado(p.id, d.pontos, conta) ? 'CONFIRMADO' : 'suspeito (não confirmado)',
      deducao ? `dedução ${p.estado === 'confirmado' ? 'aceita por quem investiga' : 'sugerida, não aceita'}; base: ${esc((p.bases ?? []).map(nome).join('; '))}`
        : `fonte ${p.nota_fonte ?? 'sem nota'}, conteúdo ${p.nota_conteudo ?? 'sem nota'}`,
      !deducao && apoios.length ? `${checar(apoios, d.relacoes.some((r) => r.tipo === 'contradiz' && (r.de === p.id || r.para === p.id))).fontes} fonte(s) independente(s)` : '',
      TIPOS[p.categoria]?.[1] ?? '', p.data_fato ? `data do fato: ${dataPorExtenso(p.data_fato)}` : '', p.quem ? `atribuído a ${esc(p.quem)}` : '',
      conta.has(p.id) ? '' : 'fora da conclusão (desligado)',
    ].filter(Boolean);
    const refs = [...new Set(apoios.map((a) => anexo.get(a.captura_id)).filter(Boolean))].map((n) => `<a href="#a${n}">[A${n}]</a>`).join(' ');
    return `<div class="p"><b>${esc(nome(p.id))}</b> ${refs}<br>${esc(p.texto)}${p.citacao ? `<blockquote>“${esc(p.citacao)}”</blockquote>` : '<br>'}<small>${marcas.join(' · ')}</small></div>`;
  };
  const dedu = vivos.filter((p) => p.tipo === 'deducao');
  const outros = vivos.filter((p) => p.tipo !== 'deducao');
  const alegacoes = outros.filter((p) => p.categoria === 'alegacao' || p.sobre === 'ideia');
  const hipoteses = outros.filter((p) => p.categoria === 'hipotese' && !alegacoes.includes(p));
  const fatos = outros.filter((p) => !alegacoes.includes(p) && !hipoteses.includes(p));
  const tempo = linhaDoTempo(outros);
  const conclusao: string = caso.conclusao?.porCombinacao?.[caso.conclusao?.ultima] ?? '';
  const lacunas = [
    ...(ent.incerto ?? []).map((x: string) => `Incerto no pedido: ${esc(x)}`),
    `${outros.filter((p) => !p.nota_fonte || !p.nota_conteudo).length} de ${outros.length} ponto(s) sem as duas notas.`,
    `${tempo.semData.length} ponto(s) sem data do fato.`,
    ...d.falharam.map((f) => `Não lida: ${esc(f.titulo || f.url)} (${esc(f.motivo)})`),
  ];

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Relatório: ${esc(caso.titulo)}</title>
<style>body{font:14px/1.5 sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#111}h2{border-bottom:1px solid #999;margin-top:28px;font-size:17px}
.p{margin:10px 0;break-inside:avoid}blockquote{margin:4px 0 4px 12px;color:#444;font-style:italic}small,.v{color:#555}a{word-break:break-all}
table{border-collapse:collapse;width:100%;font-size:12px}td,th{border:1px solid #bbb;padding:4px 6px;text-align:left;vertical-align:top}code{font-size:11px;word-break:break-all}</style></head><body>
<h1>Relatório de investigação</h1>
<p><b>${esc(caso.titulo)}</b><br>Caso ${caso.id} · gerado em ${quando(d.geradoEm)} · criado em ${quando(caso.criado_em)}</p>
<p><small>Gerado pelo Xeróque Romes, com uso de inteligência artificial. Não é laudo pericial nem veredito: “confirmado” significa apenas notas A1, A2, B1 ou B2 dadas por quem investiga. Confira as fontes antes de usar.</small></p>
${secao('1. Identificação e finalidade', `<table>${[['Perfil', d.perfil?.nome], ...CAMPOS_FICHA.filter(([k]) => k !== 'escopo' && k !== 'fora').map(([k, r]) => [r, ficha[k]])]
    .map(([r, v]) => `<tr><th>${esc(r)}</th><td>${v ? esc(v) : '<span class="v">não informado</span>'}</td></tr>`).join('')}</table>${d.perfil?.aviso ? `<p><small>${esc(d.perfil.aviso)}</small></p>` : ''}`)}
${secao('2. Pergunta, escopo e limites', `<p>Pedido: ${esc(caso.alegacao)}<br>Pergunta investigada: ${esc(ent.pergunta)}</p><p>Dentro do escopo: ${esc(ficha.escopo) || 'não informado'}<br>Fora do escopo: ${esc(ficha.fora) || 'não informado'}</p>`)}
${secao('3. Métodos e ferramentas', `<p>Busca e leitura de páginas públicas, sem contornar bloqueios; seleção de trechos por código; organização dos pontos por IA; notas e decisões por quem investiga.</p>${lista([
    `Buscas feitas: ${esc((caso.consultas ?? []).join(' | ')) || 'nenhuma registrada'}`,
    `Ferramentas de captura: ${esc([...new Set(d.capturas.map((c) => c.ferramenta))].join(', ')) || 'nenhuma'}`,
    `Modelos de IA usados: ${esc(d.modelos.join(', ')) || 'nenhum'}`,
    `${d.capturas.length} página(s) guardada(s), ${outros.length} ponto(s), ${dedu.length} dedução(ões).`,
  ])}`)}
${secao('4. Conclusão (escrita pela IA: é apreciação, não certeza)', conclusao ? `<p>${esc(conclusao)}</p><p><small>Os números #N são os pontos abaixo.</small></p>` : '')}
${secao('5. Informações e fatos relatados', fatos.map(ponto).join(''))}
${secao('6. Alegações e opiniões', alegacoes.map(ponto).join(''))}
${secao('7. Inferências e hipóteses', [...dedu, ...hipoteses].map(ponto).join(''))}
${secao('8. Linha do tempo', lista(tempo.anos.flatMap((a) => a.itens).map((p) => `${dataPorExtenso(p.data_fato!)}: ${esc(nome(p.id))}`)))}
${secao('9. Relações entre pontos', lista(d.relacoes.filter((r) => porId.has(r.de) && porId.has(r.para)).map((r) => `${esc(nome(r.de))} <b>${esc(RELACOES[r.tipo] ?? r.tipo)}</b> ${esc(nome(r.para))} — ${r.confirmada ? 'confirmada' : 'não confirmada'}${r.citacao ? ` <i>“${esc(r.citacao)}”</i>` : ''}`)))}
${secao('10. Pessoas e organizações citadas', lista(d.pessoas.filter((p) => p.tipo !== 'organizacao').map(pessoa)) + (d.pessoas.some((p) => p.tipo === 'organizacao') ? `<h3>Organizações</h3>${lista(d.pessoas.filter((p) => p.tipo === 'organizacao').map(pessoa))}` : '') + (ligacoes.length ? `<h3>Ligações</h3>${lista(ligacoes)}` : ''))}
${secao('11. Lacunas e incertezas', lista(lacunas))}
${secao('12. Legenda das notas', `<p>Fonte: ${Object.entries(FONTE).map(([k, v]) => `${k} = ${esc(v)}`).join('; ')}.<br>Conteúdo: ${Object.entries(CONTEUDO).map(([k, v]) => `${k} = ${esc(v)}`).join('; ')}.</p>`)}
${secao('Anexo: páginas coletadas', d.capturas.length ? `<table><tr><th>Nº</th><th>Página</th><th>Coletada em</th><th>SHA-256</th></tr>${d.capturas.map((c, i) => `<tr id="a${i + 1}"><td>A${i + 1}</td><td>${esc(c.titulo)}<br>${endereco(c.url_final)}</td><td>${quando(c.capturado_em)}</td><td>texto lido: <code>${c.hash}</code>${sha256(c.texto) === c.hash ? '' : ' <b>NÃO CONFERE com o texto guardado</b>'}${c.original_sha ? `<br>arquivo original: <code>${c.original_sha}</code>` : ''}${c.print_hash ? `<br>print (${quando(c.print_em)}): <code>${c.print_hash}</code>` : ''}</td></tr>`).join('')}</table>` : '')}
<p><small>O SHA-256 deste relatório é mostrado no app no momento em que ele é gerado (não pode estar dentro do próprio arquivo). Ele mostra se o arquivo mudou depois disso; não é assinatura digital nem carimbo de tempo.</small></p>
<p>Responsável: ${esc(ficha.responsavel) || '______________________'}<br><br>Assinatura: ______________________&emsp;Data: ____/____/______</p>
</body></html>`;
}
