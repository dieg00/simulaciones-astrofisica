/* Menú: enseña las fichas y abre cada simulación, descomprimida al momento, en su propio marco.
 * El marco las aísla: no comparten variables ni estilos, y al cerrarlo se libera toda su memoria. */
const $ = (id) => document.getElementById(id);
const { version, fecha, fichas } = JSON.parse($('fichas').textContent);
const TITULO = document.title;

// ---- menú ----
const crea = (etiqueta, clase, texto) => {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto) e.textContent = texto;
  return e;
};
const llano = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function tarjeta(f) {
  const b = crea('button', 'sim');
  const foto = crea(f.miniatura ? 'img' : 'span', 'foto');
  if (f.miniatura) { foto.src = f.miniatura; foto.alt = ''; }
  const datos = crea('span', 'datos', `${f.tema} · ${f.autores.join(', ')}`);
  if (f.estado === 'en pruebas') datos.append(' · ', crea('em', '', 'En pruebas'));
  b.append(foto, crea('b', '', f.titulo), crea('span', '', f.descripcion), datos);
  b.dataset.id = f.id;
  b.onclick = () => { location.hash = f.id; };
  return b;
}

let tema = '';
function pinta() {
  const q = llano($('texto').value.trim());
  const vistas = fichas.filter((f) => (!tema || f.tema === tema) && llano([f.titulo, f.descripcion, f.tema, ...f.autores].join(' ')).includes(q));
  $('rejilla').replaceChildren(...vistas.map(tarjeta));
  $('nada').hidden = vistas.length > 0;
  for (const b of $('temas').children) b.setAttribute('aria-pressed', b.dataset.tema === tema);
}
const orden = new Intl.Collator('es').compare;
fichas.sort((a, b) => orden(a.tema, b.tema) || orden(a.titulo, b.titulo));
const temas = [...new Set(fichas.map((f) => f.tema))];
$('temas').append(...['', ...temas].map((t) => {
  const b = crea('button', '', t || 'Todas');
  b.dataset.tema = t;
  b.onclick = () => { tema = t; pinta(); };
  return b;
}));
$('temas').hidden = temas.length < 2;
$('busca').hidden = fichas.length < 9;
$('texto').oninput = pinta;
pinta();
$('pie').textContent = `Versión ${version}, ${fecha.split('-').reverse().join('/')}`;

// ---- visor ----
// los enlaces de una simulación se abren en otra pestaña, no dentro del marco
const ENLACES = `<script>addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(a&&/^https?:/.test(a.getAttribute('href'))){a.target='_blank';a.rel='noopener'}},true)</script>`;

async function lee(id) {
  const bytes = Uint8Array.from(atob($(`sim-${id}`).textContent), (c) => c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

let abierta = '';
async function navega() {
  const id = decodeURIComponent(location.hash.slice(1)), f = fichas.find((x) => x.id === id), anterior = abierta;
  if (f && id === abierta) return;
  abierta = f ? id : '';
  document.querySelector('#hueco iframe')?.remove();
  $('menu').hidden = !!f;
  $('visor').hidden = !f;
  document.title = f ? `${f.titulo} · ${TITULO}` : TITULO;
  if (!f) { document.querySelector(`.sim[data-id="${anterior}"]`)?.focus(); return; }
  $('nombre').textContent = f.titulo;
  $('aviso').textContent = 'Abriendo…';
  try {
    const html = await lee(id);
    if (abierta !== id) return;
    const marco = crea('iframe');
    marco.title = f.titulo;
    marco.allow = 'fullscreen; autoplay';
    marco.srcdoc = html.replace(/<head[^>]*>/i, (h) => h + ENLACES);
    marco.onload = () => marco.contentWindow.focus();
    $('hueco').append(marco);
  } catch (e) {
    console.error(e);
    if (abierta === id) $('aviso').textContent = 'No se ha podido abrir. Prueba con una versión reciente de Chrome, Safari, Firefox o Edge.';
  }
}
$('volver').onclick = () => { location.hash = ''; };
$('completa').onclick = () => $('hueco').requestFullscreen?.();
$('completa').hidden = !document.fullscreenEnabled;
addEventListener('hashchange', navega);
navega();
