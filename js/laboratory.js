/* ===============================
   laboratory.js — Simulador Integrado
   Procesos • Calor • Dilatación + IA
=============================== */

/* -----------------------------
   UTIL: selector DOM y formato
------------------------------ */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const fmt = (n, d = 4) => (Number(n).toFixed(d));

/* -----------------------------
   NAVEGACIÓN entre secciones (IA / Procesos / Calor / Dilatación)
------------------------------ */
$$('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.nav-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    const target = btn.dataset.target;
    $$('.section').forEach(s => s.classList.remove('active'));
    const sec = document.getElementById(target);
    if (sec) sec.classList.add('active');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
});

/* -----------------------------
   CONSTANTES & utilidades físicas
------------------------------ */
const R = 8.314462618; // J/(mol·K)
const GAMMA_AIR = 1.4; // γ aproximado

// tabla básica de conductividades y coef. para dilatación
const MATERIALS = {
  metal: { k: 200, name: "Metal (ej: acero/Al)", kDesc: "≈200 W/m·K" },
  madera: { k: 0.15, name: "Madera", kDesc: "≈0.15 W/m·K" },
  vidrio: { k: 1.0, name: "Vidrio", kDesc: "≈1 W/m·K" }
};

const DIL_COEFF = {
  aluminio: 23e-6,
  acero: 12e-6,
  vidrio: 9e-6
};

/* -----------------------------
   GRÁFICAS (Chart.js) — inicialización
------------------------------ */
let chartPV = null;
let chartCalor = null;

function createPVChart() {
  const ctx = document.getElementById('chart-pv').getContext('2d');
  if (chartPV) chartPV.destroy();
  chartPV = new Chart(ctx, {
    type: 'line',
    data: { datasets: [] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 800, easing: 'easeOutQuart' },
      scales: {
        x: { type: 'linear', title: { display: true, text: 'Volumen (m³)' } },
        y: { title: { display: true, text: 'Presión (Pa)' } }
      },
      plugins: { legend: { display: false } }
    }
  });
}

function createCalorChart() {
  const ctx = document.getElementById('chart-calor').getContext('2d');
  if (chartCalor) chartCalor.destroy();
  chartCalor = new Chart(ctx, {
    type: 'line',
    data: { datasets: [] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 400 },
      scales: {
        x: { title: { display: true, text: 'Tiempo (s)' } },
        y: { title: { display: true, text: 'Temperatura (°C)' } }
      },
      plugins: { legend: { position: 'top' } }
    }
  });
}

// correr inicializaciones
createPVChart();
createCalorChart();

/* =========================================
   MÓDULO: PROCESOS TERMODINÁMICOS
========================================= */

const procBtn = document.getElementById('proc-run');
if (procBtn) procBtn.addEventListener('click', runProceso);

function runProceso() {
  const T0 = Number($('#proc-T0').value); // K
  const P0 = Number($('#proc-P0').value); // Pa
  const V0 = Number($('#proc-V0').value); // m3
  const Q   = $('#proc-Q').value === "" ? null : Number($('#proc-Q').value);
  const tipo = $('#proceso-select').value;

  const outEl = $('#proc-results');
  outEl.innerHTML = ''; // limpiar

  if (!T0 || !P0 || !V0) {
    outEl.innerHTML = '<p style="color:#ffb4a2"><b>Error:</b> completa T0, P0 y V0.</p>';
    return;
  }

  // n calculado a partir del estado inicial: n = P0 V0 / (R T0)
  const n = (P0 * V0) / (R * T0);

  let ptsPV = [];
  let logHTML = [];
  let resumenIA = '';

  if (tipo === 'isotermico') {
    if (Q === null) {
      outEl.innerHTML = '<p style="color:#ffb4a2"><b>Nota:</b> para isotérmico indica Q (si quieres calcular V2 por Q)</p>';
    }
    let V2 = null;
    if (Q !== null) {
      V2 = V0 * Math.exp(Q / (n * R * T0));
    } else {
      V2 = V0 * 2;
    }
    const P2 = (n * R * T0) / V2;
    const W = Q !== null ? Q : (n * R * T0 * Math.log(V2 / V0));

    const steps = 120;
    const minV = Math.min(V0, V2) * 0.9;
    const maxV = Math.max(V0, V2) * 1.1;
    for (let i = 0; i <= steps; i++) {
      const V = minV + (maxV - minV) * (i / steps);
      const P = (n * R * T0) / V;
      ptsPV.push({ x: V, y: P });
    }

    logHTML = [
      `<b>Isotérmico (T constante)</b>`,
      `Moles (n): ${fmt(n,4)} mol`,
      `Volumen final V₂: ${fmt(V2,6)} m³`,
      `Presión final P₂: ${fmt(P2,4)} Pa`,
      `Trabajo W (aprox): ${fmt(W,3)} J`,
      `Q (entrada): ${Q === null ? 'No ingresado (se asumió V₂)' : fmt(Q,3)+' J'}`
    ];

    resumenIA =
`Simulación de PROCESO ISOTÉRMICO (T constante).

Datos de entrada:
- T₀ = ${fmt(T0,3)} K
- P₀ = ${fmt(P0,3)} Pa
- V₀ = ${fmt(V0,6)} m³
- Q ingresado = ${Q === null ? 'no especificado' : fmt(Q,3) + ' J'}

Cálculos principales:
- n (moles) ≈ ${fmt(n,4)} mol
- V₂ ≈ ${fmt(V2,6)} m³
- P₂ ≈ ${fmt(P2,4)} Pa
- Trabajo W ≈ ${fmt(W,3)} J

Explica desde la termodinámica:
1) Por qué en un proceso isotérmico la temperatura se mantiene constante pero cambian P y V.
2) Cómo se interpreta el signo y la magnitud del trabajo y del calor.
3) Qué ocurre con la energía interna del gas en este caso.`;
  }

  if (tipo === 'isobarico') {
    if (Q === null) {
      outEl.innerHTML = '<p style="color:#ffb4a2"><b>Nota:</b> para isobárico indica Q (necesario para T₂)</p>';
    }
    const Cp = (GAMMA_AIR * R) / (GAMMA_AIR - 1);
    const T2 = Q !== null ? T0 + Q / (n * Cp) : T0 * 1.2;
    const V2 = (n * R * T2) / P0;
    const W = P0 * (V2 - V0);

    const minV = Math.min(V0, V2) * 0.95;
    const maxV = Math.max(V0, V2) * 1.05;
    for (let i = 0; i <= 80; i++) {
      const V = minV + (maxV - minV) * (i / 80);
      const P = P0;
      ptsPV.push({ x: V, y: P });
    }

    logHTML = [
      `<b>Isobárico (P constante)</b>`,
      `Moles (n): ${fmt(n,4)} mol`,
      `Temperatura final T₂: ${fmt(T2,4)} K`,
      `Volumen final V₂: ${fmt(V2,6)} m³`,
      `Trabajo W: ${fmt(W,3)} J`,
      `Q (entrada): ${Q === null ? 'No ingresado' : fmt(Q,3)+' J'}`
    ];

    resumenIA =
`Simulación de PROCESO ISOBÁRICO (P constante).

Datos de entrada:
- T₀ = ${fmt(T0,3)} K
- P₀ = ${fmt(P0,3)} Pa
- V₀ = ${fmt(V0,6)} m³
- Q ingresado = ${Q === null ? 'no especificado' : fmt(Q,3) + ' J'}

Cálculos principales:
- n (moles) ≈ ${fmt(n,4)} mol
- T₂ ≈ ${fmt(T2,4)} K
- V₂ ≈ ${fmt(V2,6)} m³
- Trabajo W ≈ ${fmt(W,3)} J

Explica:
1) Cómo se relacionan Q, ΔT y ΔV en un proceso isobárico.
2) Cómo interpretar el signo del trabajo.
3) Qué ocurre con la energía interna y el calor en este escenario.`;
  }

  if (tipo === 'isocorico') {
    if (Q === null) {
      outEl.innerHTML = '<p style="color:#ffb4a2"><b>Nota:</b> para isocórico indica Q</p>';
    }
    const Cv = R / (GAMMA_AIR - 1);
    const T2 = Q !== null ? T0 + Q / (n * Cv) : T0 * 1.15;
    const P2 = (n * R * T2) / V0;

    const minT = Math.min(T0, T2);
    const maxT = Math.max(T0, T2);
    for (let i = 0; i <= 60; i++) {
      const T = minT + (maxT - minT) * (i / 60);
      const P = (n * R * T) / V0;
      ptsPV.push({ x: V0, y: P });
    }

    logHTML = [
      `<b>Isocórico (V constante)</b>`,
      `Moles (n): ${fmt(n,4)} mol`,
      `Temperatura final T₂: ${fmt(T2,4)} K`,
      `Presión final P₂: ${fmt(P2,4)} Pa`,
      `Trabajo W: 0 (V constante)`,
      `Q (entrada): ${Q === null ? 'No ingresado' : fmt(Q,3)+' J'}`
    ];

    resumenIA =
`Simulación de PROCESO ISOCÓRICO (V constante).

Datos de entrada:
- T₀ = ${fmt(T0,3)} K
- P₀ = ${fmt(P0,3)} Pa
- V₀ = ${fmt(V0,6)} m³
- Q ingresado = ${Q === null ? 'no especificado' : fmt(Q,3) + ' J'}

Cálculos principales:
- n (moles) ≈ ${fmt(n,4)} mol
- T₂ ≈ ${fmt(T2,4)} K
- P₂ ≈ ${fmt(P2,4)} Pa
- Trabajo W = 0 (al ser V constante)

Explica:
1) Por qué en un proceso isocórico el trabajo es cero.
2) Cómo se refleja el calor agregado o retirado en la presión y la temperatura.
3) Qué ocurre con la energía interna del gas.`;
  }

  if (tipo === 'adiabatico') {
    const k = P0 * Math.pow(V0, GAMMA_AIR);
    const V2 = V0 * 0.7; // compresión ejemplo
    const P2 = k / Math.pow(V2, GAMMA_AIR);
    const T2 = (P2 * V2) / (n * R);
    const W = (P0 * V0 - P2 * V2) / (GAMMA_AIR - 1);

    const steps = 120;
    const minV = Math.min(V0, V2) * 0.95;
    const maxV = Math.max(V0, V2) * 1.05;
    for (let i = 0; i <= steps; i++) {
      const V = minV + (maxV - minV) * (i / steps);
      const P = k / Math.pow(V, GAMMA_AIR);
      ptsPV.push({ x: V, y: P });
    }

    logHTML = [
      `<b>Adiabático (Q = 0)</b>`,
      `Moles (n): ${fmt(n,4)} mol`,
      `Volumen final V₂ (sim.): ${fmt(V2,6)} m³`,
      `Presión final P₂: ${fmt(P2,4)} Pa`,
      `Temperatura final T₂: ${fmt(T2,4)} K`,
      `Trabajo W: ${fmt(W,3)} J`
    ];

    resumenIA =
`Simulación de PROCESO ADIABÁTICO (Q = 0).

Datos de entrada:
- T₀ = ${fmt(T0,3)} K
- P₀ = ${fmt(P0,3)} Pa
- V₀ = ${fmt(V0,6)} m³

Cálculos principales:
- n (moles) ≈ ${fmt(n,4)} mol
- V₂ (ejemplo) ≈ ${fmt(V2,6)} m³
- P₂ ≈ ${fmt(P2,4)} Pa
- T₂ ≈ ${fmt(T2,4)} K
- Trabajo W ≈ ${fmt(W,3)} J
- Q = 0 (por definición adiabática)

Explica:
1) Por qué en un proceso adiabático no hay intercambio de calor.
2) Cómo se relacionan P y V mediante PV^γ = cte.
3) Qué nos dice el signo del trabajo sobre si el gas se comprime o se expande.`;
  }

  // Mostrar resultados en la tarjeta de la derecha
  outEl.innerHTML = logHTML.map(l => `<div>${l}</div>`).join('');

  // Dibujar la curva P-V
  drawPVAnimated(ptsPV);

  // Enviar resumen al panel de IA
  if (resumenIA) {
    updateIAContext(resumenIA);
  }
}

/* -----------------------------
   FUNCION: dibuja P-V con animación
------------------------------ */
async function drawPVAnimated(points) {
  if (!chartPV) createPVChart();
  points.sort((a,b) => a.x - b.x);

  const dataset = {
    label: 'Curva P-V',
    data: [],
    borderColor: 'rgba(56,189,248,0.95)',
    backgroundColor: function(context) {
      const chart = context.chart;
      const {ctx, chartArea} = chart;
      if (!chartArea) return null;
      const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
      gradient.addColorStop(0, 'rgba(56,189,248,0.12)');
      gradient.addColorStop(1, 'rgba(56,189,248,0.02)');
      return gradient;
    },
    borderWidth: 3,
    pointRadius: 0,
    tension: 0.35
  };

  chartPV.data.datasets = [dataset];
  chartPV.update();

  for (let i=0; i<points.length; i++) {
    dataset.data.push(points[i]);
    chartPV.update('none');
    await sleep(12);
  }

  chartPV.update();
}

function sleep(ms) {
  return new Promise(res => setTimeout(res, ms));
}

/* =========================================
   MÓDULO: TRANSFERENCIA DE CALOR
========================================= */

const calorBtn = document.getElementById('calor-run');
if (calorBtn) calorBtn.addEventListener('click', runCalor);

function runCalor() {
  const material = $('#calor-material').value;
  const area = Number($('#calor-area').value) || 0.01;
  const L = Number($('#calor-length').value) || 0.01;

  let k = null;
  if (material === 'personalizado') {
    k = Number($('#calor-k').value);
    if (!k || k <= 0) {
      $('#calor-results').innerHTML = `<p style="color:#ffb4a2">Ingrese conductividad válida.</p>`;
      return;
    }
  } else {
    k = MATERIALS[material].k;
  }

  const TA0 = Number($('#calor-TA').value);
  const TB0 = Number($('#calor-TB').value);

  if (isNaN(TA0) || isNaN(TB0)) {
    $('#calor-results').innerHTML = `<p style="color:#ffb4a2">Ingrese temperaturas A y B.</p>`;
    return;
  }

  // Fourier estacionario: q_dot (W) = k * A * (TA - TB) / L
  const qdot = k * area * (TA0 - TB0) / L;

  // Simulación transitoria lumped
  const m = 1.0;
  const c = 4180;
  const tmax = 30;
  const dt = 0.5;
  let t = 0;
  let TB = TB0;
  const points = [];

  while (t <= tmax) {
    TB = TB + (qdot / (m * c)) * dt;
    points.push({ x: t, y: TB });
    t += dt;
  }

  $('#calor-results').innerHTML = `<div class="results-box">
    <div><b>Flujo térmico (estacionario):</b> ${fmt(qdot,3)} W</div>
    <div><b>Nota:</b> simulación transitoria con m=1 kg, c=4180 J/kgK (modelo simplificado para demo)</div>
  </div>`;

  if (!chartCalor) createCalorChart();
  chartCalor.data.datasets = [{
    label: `T_B(t) — k=${k} W/mK`,
    data: points,
    borderColor: 'rgba(99,102,241,0.95)',
    backgroundColor: 'rgba(99,102,241,0.12)',
    pointRadius: 2,
    tension: 0.25
  }];
  chartCalor.update();

  // Resumen para IA
  const resumenIA =
`Simulación de TRANSFERENCIA DE CALOR por conducción.

Datos de entrada:
- Material: ${material} (k ≈ ${k} W/m·K)
- Área A = ${fmt(area,4)} m²
- Longitud/espesor L = ${fmt(L,4)} m
- Temperatura A (T_A) = ${fmt(TA0,3)} °C
- Temperatura B (T_B inicial) = ${fmt(TB0,3)} °C

Cálculo estacionario:
- Flujo de calor q̇ ≈ ${fmt(qdot,3)} W

Modelo transitorio (demo):
- Se considera un cuerpo de 1 kg con c ≈ 4180 J/kgK.
- Se muestra la evolución aproximada de T_B(t) en la gráfica.

Explica:
1) Cómo influye la conductividad térmica k en el flujo de calor.
2) Cómo afectan A, L y ΔT al valor de q̇.
3) Qué limitaciones tiene este modelo simplificado y qué se esperaría en un sistema real.`;

  updateIAContext(resumenIA);
}

/* =========================================
   MÓDULO: DILATACIÓN TÉRMICA
========================================= */

const dilBtn = document.getElementById('dil-run');
if (dilBtn) dilBtn.addEventListener('click', runDilatacion);

function runDilatacion() {
  let alpha = null;
  const material = $('#dil-material').value;
  if (material === 'personalizado') {
    alpha = Number($('#dil-alpha').value);
    if (!alpha || alpha <= 0) {
      $('#dil-results').innerHTML = `<p style="color:#ffb4a2">Ingrese α válido.</p>`;
      return;
    }
  } else {
    alpha = DIL_COEFF[material];
  }

  const L0 = Number($('#dil-L0').value) || 1.0;
  const Ti = Number($('#dil-Ti').value);
  const Tf = Number($('#dil-Tf').value);

  if (isNaN(Ti) || isNaN(Tf)) {
    $('#dil-results').innerHTML = `<p style="color:#ffb4a2">Ingrese temperaturas inicial y final.</p>`;
    return;
  }

  const dT = Tf - Ti;
  const dL = L0 * alpha * dT;
  const Lf = L0 + dL;

  $('#dil-results').innerHTML = `<div class="results-box">
    <div><b>Material:</b> ${material}</div>
    <div><b>α:</b> ${alpha.toExponential(3)} 1/°C</div>
    <div><b>ΔT:</b> ${fmt(dT,3)} °C</div>
    <div><b>ΔL:</b> ${fmt(dL,6)} m</div>
    <div><b>Longitud final:</b> ${fmt(Lf,6)} m</div>
  </div>`;

  // animación visual
  let area = document.getElementById('dil-bar-area');
  if (!area) {
    area = document.createElement('div');
    area.id = 'dil-bar-area';
    area.style.marginTop = '12px';
    area.style.background = '#0b1220';
    area.style.padding = '12px';
    area.style.borderRadius = '8px';
    area.style.border = '1px solid rgba(255,255,255,0.04)';
    const container = $('#section-dilatacion');
    if (container) container.appendChild(area);
  }
  area.innerHTML = '';
  const barCont = document.createElement('div');
  barCont.style.height = '36px';
  barCont.style.background = '#071127';
  barCont.style.borderRadius = '8px';
  barCont.style.position = 'relative';
  barCont.style.overflow = 'hidden';
  barCont.style.border = '1px solid rgba(255,255,255,0.04)';
  const bar = document.createElement('div');
  bar.style.height = '100%';
  bar.style.width = `${Math.min(500, Math.max(50, L0*100))}px`;
  bar.style.background = 'linear-gradient(90deg,#06b6d4,#60a5fa)';
  bar.style.transition = 'width 1.6s ease';
  bar.style.borderRadius = '6px';
  barCont.appendChild(bar);
  area.appendChild(barCont);

  const initialWidth = parseFloat(bar.style.width);
  const finalWidth = Math.min(500, Math.max(50, (Lf) * 100));
  setTimeout(() => { bar.style.width = finalWidth + 'px'; }, 80);

  const resumenIA =
`Simulación de DILATACIÓN TÉRMICA LINEAL.

Datos de entrada:
- Material: ${material}
- Coeficiente de dilatación α ≈ ${alpha.toExponential(3)} 1/°C
- Longitud inicial L₀ = ${fmt(L0,6)} m
- Temperatura inicial T_i = ${fmt(Ti,3)} °C
- Temperatura final T_f = ${fmt(Tf,3)} °C

Cálculos:
- ΔT = T_f - T_i = ${fmt(dT,3)} °C
- ΔL = L₀ · α · ΔT ≈ ${fmt(dL,6)} m
- Longitud final L_f ≈ ${fmt(Lf,6)} m

Explica:
1) Cómo influye el signo de ΔT (calentamiento o enfriamiento) en ΔL.
2) Por qué materiales diferentes (aluminio, acero, vidrio) dilatan de forma distinta.
3) Ejemplos de aplicaciones prácticas donde esta dilatación sea relevante (puentes, rieles, recipientes, etc.).`;

  updateIAContext(resumenIA);
}

/* -----------------------------
   UTILIDADES: llenar tabla de dilatación
------------------------------ */
function fillDilationTable() {
  const tbody = document.querySelector('#dil-table tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  const rows = [
    ['Aluminio', '23 × 10⁻⁶'],
    ['Acero', '12 × 10⁻⁶'],
    ['Vidrio', '9 × 10⁻⁶'],
    ['Cobre', '16 × 10⁻⁶'],
    ['Latón', '19 × 10⁻⁶'],
    ['Plomo', '29 × 10⁻⁶']
  ];
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r[0]}</td><td>${r[1]}</td>`;
    tbody.appendChild(tr);
  });
}
fillDilationTable();

/* -----------------------------
   UX: selects personalizados
------------------------------ */
const calorMatSel = $('#calor-material');
if (calorMatSel) {
  calorMatSel.addEventListener('change', () => {
    const val = calorMatSel.value;
    $('#calor-custom').style.display = val === 'personalizado' ? 'block' : 'none';
  });
}

const dilMatSel = $('#dil-material');
if (dilMatSel) {
  dilMatSel.addEventListener('change', () => {
    const val = dilMatSel.value;
    $('#dil-custom').style.display = val === 'personalizado' ? 'block' : 'none';
  });
}

/* -----------------------------
   INTEGRACIÓN SIMPLE CON LA IA
   (rellena el textarea #ia-context)
------------------------------ */
function updateIAContext(texto) {
  const area = document.getElementById('ia-context');
  if (!area) return;
  area.value = texto;
}

/* -----------------------------
   Mensaje final consola
------------------------------ */
console.log('laboratory.js cargado — Procesos, Calor, Dilatación + IA lista.');
