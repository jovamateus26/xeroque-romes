import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { montarPacote, nomeSeguro } from './pacote';

test('o pacote abre no unzip e as somas conferem', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'pacote-'));
  writeFileSync(join(pasta, 'p.zip'), montarPacote('<p>relatório</p>', [{ texto: 'lido', original: Buffer.from('<html>x</html>'), print: Buffer.from('jpg') }],
    [{ id: 7, nome: '../../fora.txt', bytes: null, conteudo: 'colado' }]));
  execFileSync('unzip', ['-q', 'p.zip'], { cwd: pasta });
  const saida = execFileSync('sha256sum', ['-c', 'SHA256SUMS'], { cwd: pasta }).toString();
  assert.match(saida, /originais\/A1\.html: /);
  assert.match(saida, /prints\/A1\.jpg: /);
  assert.match(saida, /material\/7-_\.\._fora\.txt: /);
  assert.equal(nomeSeguro('../../etc'), '_.._etc');
});
