/** Desenho próprio, gerado em canvas no navegador: esferas texturizadas e o fundo de neurônios apagados. */
export type Cor = 'azul' | 'branco' | 'lilas' | 'ouro';
const CORES: Record<Cor, [string, string, string, string]> = { // centro, meio, borda, brilho
  azul: ['#04303f', '#0e8fb0', '#8ef4ff', 'rgba(30,200,255,.85)'],
  branco: ['#4a555c', '#aebcc4', '#ffffff', 'rgba(220,240,255,.75)'],
  lilas: ['#241a3d', '#6d5a9e', '#d9ccff', 'rgba(165,135,255,.7)'],
  ouro: ['#3a1d00', '#c4830f', '#ffd257', 'rgba(255,170,30,.9)'],
};

/** Sorteio com semente: o desenho sai igual a cada vez. */
function sorteio(s: number) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function contorno(c: CanvasRenderingContext2D, x: number, y: number, r: number, rnd: () => number, aspereza: number) {
  const n = 28, pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, rr = r * (1 + (rnd() - 0.5) * aspereza);
    return [x + Math.cos(a) * rr, y + Math.sin(a) * rr];
  });
  c.beginPath();
  for (let i = 0; i <= n; i++) {
    const [ax, ay] = pts[i % n], [bx, by] = pts[(i + 1) % n];
    if (!i) c.moveTo((ax + bx) / 2, (ay + by) / 2); else c.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
  }
  c.closePath();
}

/** Imagem de 200x200 com a esfera de raio 60 no centro; o resto é o halo. `cauda` é a das pistas. */
function esfera(cor: Cor, semente: number, cauda: boolean) {
  const t = document.createElement('canvas');
  t.width = t.height = 200;
  const c = t.getContext('2d')!, rnd = sorteio(semente), [centro, meio, borda, brilho] = CORES[cor];
  if (cauda) {
    c.strokeStyle = borda; c.lineCap = 'round'; c.shadowColor = brilho; c.shadowBlur = 12;
    for (const [ang, comp, larg] of [[1.9, 38, 7], [-1.2, 16, 5], [0.3, 12, 4]]) {
      const x = 100 + Math.cos(ang) * 55, y = 100 + Math.sin(ang) * 55;
      c.lineWidth = larg; c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(ang + 0.4) * comp * 0.6, y + Math.sin(ang + 0.4) * comp * 0.6, x + Math.cos(ang) * comp, y + Math.sin(ang) * comp); c.stroke();
    }
    c.shadowBlur = 0;
  }
  const aspereza = cauda ? 0.2 : cor === 'ouro' ? 0.07 : 0.04;
  c.save(); c.shadowColor = brilho; c.shadowBlur = 34; contorno(c, 100, 100, 60, sorteio(semente), aspereza); c.fillStyle = meio; c.fill(); c.fill(); c.restore();
  c.save(); contorno(c, 100, 100, 60, sorteio(semente), aspereza); c.clip();
  const g = c.createRadialGradient(94, 96, 4, 100, 100, 63);
  g.addColorStop(0, centro); g.addColorStop(0.55, meio); g.addColorStop(0.95, borda);
  c.fillStyle = g; c.fillRect(0, 0, 200, 200);
  // Textura: milhares de riscos curtos, claros e escuros.
  for (let i = 0; i < (cor === 'ouro' ? 2600 : 1100); i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 62, x = 100 + Math.cos(a) * d, y = 100 + Math.sin(a) * d, v = rnd() * Math.PI * 2;
    c.strokeStyle = rnd() > 0.5 ? borda : centro; c.globalAlpha = cor === 'ouro' ? 0.25 + rnd() * 0.5 : 0.18 + rnd() * 0.45; c.lineWidth = 0.6 + rnd() * 1.8;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(v) * 4, y + Math.sin(v) * 4, x + Math.cos(v + 1.2) * 7, y + Math.sin(v + 1.2) * 7); c.stroke();
  }
  c.restore();
  return t.toDataURL();
}

function fundo() {
  const t = document.createElement('canvas');
  t.width = 1600; t.height = 1000;
  const c = t.getContext('2d')!, rnd = sorteio(91);
  const g = c.createRadialGradient(800, 480, 60, 800, 500, 950);
  g.addColorStop(0, '#030b11'); g.addColorStop(1, '#000102');
  c.fillStyle = g; c.fillRect(0, 0, 1600, 1000);
  const ramo = (x: number, y: number, ang: number, comp: number, larg: number) => {
    const x2 = x + Math.cos(ang) * comp, y2 = y + Math.sin(ang) * comp;
    c.lineWidth = larg; c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo((x + x2) / 2 + (rnd() - 0.5) * comp * 0.5, (y + y2) / 2 + (rnd() - 0.5) * comp * 0.5, x2, y2); c.stroke();
    if (larg > 0.9) for (let i = 0; i < 2; i++) ramo(x2, y2, ang + (rnd() - 0.5) * 1.7, comp * (0.55 + rnd() * 0.25), larg * 0.55);
  };
  c.lineCap = 'round';
  for (let i = 0; i < 13; i++) {
    const x = rnd() * 1600, y = rnd() * 1000, r = 8 + rnd() * 20, a = 0.07 + rnd() * 0.1;
    c.strokeStyle = `rgba(70,140,140,${a})`; c.fillStyle = `rgba(55,120,115,${a + 0.05})`;
    c.filter = rnd() > 0.5 ? 'blur(2.5px)' : 'blur(0.7px)';
    for (let k = 0; k < 6; k++) ramo(x, y, (k / 6) * Math.PI * 2 + rnd(), r * 3 + rnd() * 50, r / 4);
    contorno(c, x, y, r, rnd, 0.35); c.fill();
  }
  c.filter = 'none';
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(150,190,200,${rnd() * 0.25})`; c.beginPath(); c.arc(rnd() * 1600, rnd() * 1000, rnd() * 2.2, 0, 7); c.fill(); }
  return t.toDataURL('image/jpeg', 0.85);
}

let guardado: { fundo: string; no: Record<Cor, string>; pista: Record<Cor, string> } | null = null;
export function arte() {
  if (typeof document === 'undefined') return null;
  const cores: Cor[] = ['azul', 'branco', 'lilas', 'ouro'];
  return (guardado ??= {
    fundo: fundo(),
    no: Object.fromEntries(cores.map((c, i) => [c, esfera(c, 11 + i * 7, false)])) as Record<Cor, string>,
    pista: Object.fromEntries(cores.map((c, i) => [c, esfera(c, 5 + i * 13, true)])) as Record<Cor, string>,
  });
}
