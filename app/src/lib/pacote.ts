/** Pacote do relatório: ZIP com o relatório, os originais coletados e a lista SHA256SUMS. */
import { crc32, deflateRawSync } from 'node:zlib';
import { sha256 } from './relatorio';

export type Arquivo = { nome: string; dados: Buffer };

// shortcut: sem ZIP64, vale até 4 GB e 65 mil arquivos; trocar por uma biblioteca se um caso chegar perto.
export function zip(arquivos: Arquivo[]) {
  const corpo: Buffer[] = [], indice: Buffer[] = [];
  let pos = 0;
  for (const a of arquivos) {
    const nome = Buffer.from(a.nome, 'utf8'), dados = deflateRawSync(a.dados), comum = Buffer.alloc(26);
    comum.writeUInt16LE(20, 0); comum.writeUInt16LE(0x800, 2); comum.writeUInt16LE(8, 4); // nomes em UTF-8, deflate
    comum.writeUInt32LE(0x21, 6); // data fixa (01/01/1980): as datas da coleta estão no relatório
    comum.writeUInt32LE(crc32(a.dados), 10); comum.writeUInt32LE(dados.length, 14); comum.writeUInt32LE(a.dados.length, 18);
    comum.writeUInt16LE(nome.length, 22);
    const local = Buffer.concat([Buffer.from('PK\x03\x04'), comum, nome, dados]);
    const central = Buffer.alloc(46);
    central.write('PK\x01\x02'); central.writeUInt16LE(20, 4); comum.copy(central, 6); central.writeUInt32LE(pos, 42);
    corpo.push(local); indice.push(central, nome);
    pos += local.length;
  }
  const dir = Buffer.concat(indice), fim = Buffer.alloc(22);
  fim.write('PK\x05\x06'); fim.writeUInt16LE(arquivos.length, 8); fim.writeUInt16LE(arquivos.length, 10);
  fim.writeUInt32LE(dir.length, 12); fim.writeUInt32LE(pos, 16);
  return Buffer.concat([...corpo, dir, fim]);
}

const extensao = (d: Buffer) => (d.subarray(0, 5).toString() === '%PDF-' ? 'pdf' : /^\s*</.test(d.subarray(0, 200).toString()) ? 'html' : 'txt');
/** O nome veio de fora: nada de pasta nem caractere que o sistema de quem abre não aceite. */
export const nomeSeguro = (n: string) => n.replace(/[^\p{L}\p{N}._ -]+/gu, '_').replace(/^[. ]+/, '').slice(-80) || 'arquivo';

const LEIAME = `relatorio.html  o relatório, igual ao baixado sozinho
originais/      cada página como foi baixada (A1, A2... como no anexo do relatório)
texto/          o texto que foi lido de cada uma
prints/         a imagem de cada página, tirada em visita própria (data no relatório)
material/       o que quem investiga enviou
SHA256SUMS      o código de cada arquivo. Para conferir: sha256sum -c SHA256SUMS

ATENÇÃO: os originais são páginas de terceiros e podem ter scripts. Abra sem conexão ou leia o texto.
`;

export function montarPacote(html: string, capturas: { texto: string; original: Buffer | null; print?: Buffer | null }[], material: { id: number; nome: string | null; bytes: Buffer | null; conteudo: string | null }[]) {
  const arquivos: Arquivo[] = [{ nome: 'relatorio.html', dados: Buffer.from(html, 'utf8') }];
  capturas.forEach((c, i) => {
    if (c.original) arquivos.push({ nome: `originais/A${i + 1}.${extensao(c.original)}`, dados: c.original });
    if (c.print) arquivos.push({ nome: `prints/A${i + 1}.jpg`, dados: c.print });
    arquivos.push({ nome: `texto/A${i + 1}.txt`, dados: Buffer.from(c.texto, 'utf8') });
  });
  for (const m of material) {
    const dados = m.bytes ?? (m.conteudo ? Buffer.from(m.conteudo, 'utf8') : null);
    if (dados) arquivos.push({ nome: `material/${m.id}-${nomeSeguro(m.nome ?? 'texto.txt')}`, dados });
  }
  const somas = arquivos.map((a) => `${sha256(a.dados)}  ${a.nome}\n`).join('');
  return zip([...arquivos, { nome: 'SHA256SUMS', dados: Buffer.from(somas) }, { nome: 'LEIAME.txt', dados: Buffer.from(LEIAME) }]);
}
