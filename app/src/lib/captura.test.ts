import test from 'node:test';
import assert from 'node:assert/strict';
import { imagemDeCapa } from './captura';

test('lê a imagem de capa com endereço relativo', () => {
  const html = '<html><head><meta property="og:image" content="/f.jpg"><meta property="og:site_name" content="Jornal"></head></html>';
  assert.deepEqual(imagemDeCapa(html, 'https://jornal.com/a'), { url: 'https://jornal.com/f.jpg', legenda: undefined, site: 'Jornal' });
  assert.equal(imagemDeCapa('<html></html>', 'https://jornal.com'), null);
});
