import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarRelatorio, sha256 } from './relatorio';

test('relatório escapa o que veio de fora, marca confirmado e confere o hash do anexo', () => {
  const ponto = { id: 1, tipo: 'informacao', estado: 'sugerido', ativo: true, cortado: false, membros: [], titulo: '<script>x</script>', texto: 'fato', nota_fonte: 'A', nota_conteudo: 1 };
  const html = montarRelatorio({
    caso: { id: 9, titulo: 'T "aspas"', alegacao: 'a', conclusao: null }, pontos: [ponto], relacoes: [], pessoas: [], falharam: [], modelos: [], geradoEm: new Date(0),
    apoios: [{ ponto_id: 1, captura_id: 5, url: 'https://a.com', texto: 't' }],
    capturas: [{ id: 5, url_final: 'javascript:alert(1)', titulo: 'p', hash: sha256('outro'), texto: 't', capturado_em: new Date(0) }],
  });
  assert.ok(!html.includes('<script>') && !html.includes('href="javascript'));
  assert.ok(html.includes('CONFIRMADO') && html.includes('[A1]') && html.includes('NÃO CONFERE'));

  const comGente = montarRelatorio({
    caso: { id: 9, titulo: 't', alegacao: 'a' }, pontos: [{ ...ponto, titulo: 'Fala', quem: 'Ana Souza', citacao: 'eu vi' }], relacoes: [], falharam: [], modelos: [], capturas: [], geradoEm: new Date(0),
    apoios: [], pessoas: [{ id: 1, nome: 'Ana Souza', apelidos: ['ana souza'] }, { id: 2, nome: 'Bia Lima', apelidos: ['bia lima'] }],
    vinculos: [{ de: 1, para: 2, tipo: 'parente', ponto_id: 1 }],
  });
  assert.ok(comGente.includes('“eu vi”') && comGente.includes('<b>é parente de</b> Bia Lima'));
});
