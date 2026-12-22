/* Ejemplo mínimo: un planeta alrededor del Sol. Bórralo y escribe aquí lo tuyo. */
const lienzo = document.getElementById('lienzo'), c = lienzo.getContext('2d');
const mando = document.getElementById('exc'), valor = document.getElementById('valor');

// posición en unidades del semieje mayor, con el Sol en el origen
function posicion(anomaliaMedia, e) {
  let E = e > 0.8 ? Math.PI : anomaliaMedia;
  for (let i = 0; i < 20; i++) { // Newton sobre la ecuación de Kepler, M = E - e sen E
    const d = (E - e * Math.sin(E) - anomaliaMedia) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return [Math.cos(E) - e, Math.sqrt(1 - e * e) * Math.sin(E)];
}

function dibuja(ms) {
  const e = +mando.value, dpr = devicePixelRatio, w = innerWidth, h = innerHeight, a = Math.min(w, h) * 0.38;
  valor.textContent = e.toLocaleString('es-ES', { minimumFractionDigits: 2 });
  if (lienzo.width !== Math.round(w * dpr) || lienzo.height !== Math.round(h * dpr)) { lienzo.width = Math.round(w * dpr); lienzo.height = Math.round(h * dpr); }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  c.translate(w / 2 + a * e, h / 2);

  c.strokeStyle = '#3a353b';
  c.beginPath(); c.ellipse(-a * e, 0, a, a * Math.sqrt(1 - e * e), 0, 0, 2 * Math.PI); c.stroke();
  c.fillStyle = '#fff0cf';
  c.beginPath(); c.arc(0, 0, 12, 0, 2 * Math.PI); c.fill();

  const [x, y] = posicion((ms / 6000 * 2 * Math.PI) % (2 * Math.PI), e); // un año dura 6 s
  c.fillStyle = '#58a4ff';
  c.beginPath(); c.arc(a * x, -a * y, 7, 0, 2 * Math.PI); c.fill();
  requestAnimationFrame(dibuja);
}
requestAnimationFrame(dibuja);
