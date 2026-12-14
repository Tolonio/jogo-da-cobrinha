"use strict";
/*
 * Jogo da cobrinha, do zero, em JavaScript puro.
 *
 * Ideia geral:
 *   - O tabuleiro é uma GRADE de 20 × 20 casas. A cobra é uma lista de casas {x, y}.
 *   - A cada "passo" do jogo, a cobra ganha uma cabeça nova na direção atual
 *     e perde o rabo (por isso parece andar). Se comeu, NÃO perde o rabo (e cresce).
 *   - O desenho acontece 60 vezes por segundo; a lógica anda num ritmo próprio, mais lento
 *     (e que acelera conforme a pontuação). Separar os dois é o "game loop" clássico.
 */

// ---------- configuração ----------
const CASAS = 20;                 // a grade tem 20 × 20 casas
const PASSO_INICIAL_MS = 140;     // tempo entre passos no começo (menor = mais rápido)
const PASSO_MINIMO_MS = 60;       // velocidade máxima
const ACELERA_MS = 3;             // quanto o passo encurta a cada comida

const DIRECOES = {
  cima: { x: 0, y: -1 },
  baixo: { x: 0, y: 1 },
  esquerda: { x: -1, y: 0 },
  direita: { x: 1, y: 0 },
};
const OPOSTA = { cima: "baixo", baixo: "cima", esquerda: "direita", direita: "esquerda" };

// ---------- elementos da página ----------
const tela = document.getElementById("tela");
const ctx = tela.getContext("2d");
// telas de celular têm 2 a 3 pixels físicos por pixel CSS: desenhamos em resolução maior
// para a cobra não ficar borrada (o CSS continua mostrando o canvas do mesmo tamanho)
tela.width = tela.height = 480 * Math.min(2, window.devicePixelRatio || 1);
const elPontos = document.getElementById("pontos");
const elRecorde = document.getElementById("recorde");
const aviso = document.getElementById("aviso");
const avisoTitulo = document.getElementById("avisoTitulo");
const avisoTexto = document.getElementById("avisoTexto");
const botaoJogar = document.getElementById("botaoJogar");

// ---------- estado do jogo ----------
let cobra, direcao, filaDirecoes, comida, pontos, passoMs, estado;
// estado: "parado" (tela inicial / fim), "jogando" ou "pausado"

// O recorde fica salvo no navegador. Em modo anônimo o localStorage pode falhar,
// então tudo vai dentro de try/catch: o jogo funciona igual, só não lembra o recorde.
function lerRecorde() {
  try { return Number(localStorage.getItem("cobrinha.recorde")) || 0; } catch { return 0; }
}
function salvarRecorde(valor) {
  try { localStorage.setItem("cobrinha.recorde", String(valor)); } catch {}
}
let recorde = lerRecorde();
elRecorde.textContent = recorde;

function novoJogo() {
  const meio = Math.floor(CASAS / 2);
  // a cobra começa com 3 casas, no meio, olhando para a direita. cobra[0] é a cabeça.
  cobra = [{ x: meio, y: meio }, { x: meio - 1, y: meio }, { x: meio - 2, y: meio }];
  direcao = "direita";
  filaDirecoes = [];
  pontos = 0;
  passoMs = PASSO_INICIAL_MS;
  elPontos.textContent = 0;
  comida = sortearComida();
  estado = "jogando";
  aviso.classList.add("escondido");
  acumulado = 0;
}

/** Sorteia uma casa vazia para a comida (nunca em cima da cobra). */
function sortearComida() {
  const ocupadas = new Set(cobra.map((c) => c.x + "," + c.y));
  const livres = [];
  for (let y = 0; y < CASAS; y++)
    for (let x = 0; x < CASAS; x++)
      if (!ocupadas.has(x + "," + y)) livres.push({ x, y });
  // sortear entre as casas LIVRES (e não sortear e repetir até achar uma livre)
  // garante que funciona até com a tela quase cheia
  return livres[Math.floor(Math.random() * livres.length)];
}

// ---------- controles ----------
/*
 * Por que uma FILA de direções e não só "direcao = nova"?
 * Se o jogador aperta ↑ e → muito rápido (antes do próximo passo), só a última valeria
 * e a curva rápida se perderia. Pior: indo para a esquerda, apertar ↑ e → rapidamente
 * faria a cobra virar direto para a direita, para dentro dela mesma.
 * Com a fila, cada tecla vira um passo, e cada uma é validada contra a anterior.
 */
function virar(nova) {
  if (estado === "parado") return;
  if (estado === "pausado") { pausar(); return; }
  const ultima = filaDirecoes.length ? filaDirecoes[filaDirecoes.length - 1] : direcao;
  if (nova === ultima || nova === OPOSTA[ultima]) return;   // ignora repetida e meia-volta
  if (filaDirecoes.length < 3) filaDirecoes.push(nova);      // limite para não acumular demais
}

const TECLAS = {
  ArrowUp: "cima", ArrowDown: "baixo", ArrowLeft: "esquerda", ArrowRight: "direita",
  w: "cima", s: "baixo", a: "esquerda", d: "direita",
  W: "cima", S: "baixo", A: "esquerda", D: "direita",
};

document.addEventListener("keydown", (e) => {
  if (TECLAS[e.key]) { e.preventDefault(); virar(TECLAS[e.key]); return; }
  if (e.key === " " || e.key === "p" || e.key === "P") {
    e.preventDefault();
    if (estado === "parado") novoJogo(); else pausar();
  }
  if (e.key === "Enter" && estado === "parado") novoJogo();
});

// deslizar o dedo: compara o ponto onde tocou com o ponto onde soltou
let toqueInicio = null;
tela.addEventListener("pointerdown", (e) => { toqueInicio = { x: e.clientX, y: e.clientY }; });
tela.addEventListener("pointerup", (e) => {
  if (!toqueInicio) return;
  const dx = e.clientX - toqueInicio.x, dy = e.clientY - toqueInicio.y;
  toqueInicio = null;
  if (Math.hypot(dx, dy) < 24) return;                       // foi um toque, não um deslize
  if (Math.abs(dx) > Math.abs(dy)) virar(dx > 0 ? "direita" : "esquerda");
  else virar(dy > 0 ? "baixo" : "cima");
});

document.querySelectorAll(".dpad [data-dir]").forEach((b) =>
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); virar(b.dataset.dir); }));

botaoJogar.addEventListener("click", () => {
  if (estado === "pausado") pausar(); else novoJogo();
});

function pausar() {
  if (estado === "jogando") {
    estado = "pausado";
    mostrarAviso("Pausado", "Espaço ou qualquer direção para continuar", "Continuar");
  } else if (estado === "pausado") {
    estado = "jogando";
    aviso.classList.add("escondido");
  }
}

// pausa sozinho se a aba perder o foco (ninguém quer morrer enquanto atende o telefone)
document.addEventListener("visibilitychange", () => { if (document.hidden && estado === "jogando") pausar(); });

function mostrarAviso(titulo, texto, botao) {
  avisoTitulo.textContent = titulo;
  avisoTexto.innerHTML = texto;
  botaoJogar.textContent = botao;
  aviso.classList.remove("escondido");
  botaoJogar.focus({ preventScroll: true });
}

// ---------- lógica: um passo do jogo ----------
function passo() {
  if (filaDirecoes.length) direcao = filaDirecoes.shift();
  const d = DIRECOES[direcao];
  const cabeca = { x: cobra[0].x + d.x, y: cobra[0].y + d.y };

  // bateu na parede?
  const foraDaGrade = cabeca.x < 0 || cabeca.y < 0 || cabeca.x >= CASAS || cabeca.y >= CASAS;
  // bateu em si mesma? (o último pedaço do rabo não conta: ele sai do lugar neste mesmo passo)
  const comeu = cabeca.x === comida.x && cabeca.y === comida.y;
  const corpo = comeu ? cobra : cobra.slice(0, -1);
  const mordeu = corpo.some((c) => c.x === cabeca.x && c.y === cabeca.y);

  if (foraDaGrade || mordeu) { fimDeJogo(); return; }

  cobra.unshift(cabeca);                       // cabeça nova na frente...
  if (comeu) {
    pontos += 1;
    elPontos.textContent = pontos;
    passoMs = Math.max(PASSO_MINIMO_MS, passoMs - ACELERA_MS);   // fica mais rápido
    if (cobra.length === CASAS * CASAS) { vitoria(); return; }
    comida = sortearComida();
  } else {
    cobra.pop();                               // ...e o rabo sai (se não comeu)
  }
}

function fimDeJogo() {
  estado = "parado";
  const novoRecorde = pontos > recorde;
  if (novoRecorde) { recorde = pontos; salvarRecorde(recorde); elRecorde.textContent = recorde; }
  mostrarAviso(
    novoRecorde ? "Novo recorde!" : "Fim de jogo",
    `Você fez <b>${pontos}</b> ${pontos === 1 ? "ponto" : "pontos"}.`,
    "Jogar de novo",
  );
}

function vitoria() {
  estado = "parado";
  recorde = Math.max(recorde, pontos);
  salvarRecorde(recorde);
  elRecorde.textContent = recorde;
  mostrarAviso("Você zerou!", "A cobra ocupou o tabuleiro inteiro.", "Jogar de novo");
}

// ---------- desenho ----------
const CORES = {
  grade: "#182039",
  cobraCabeca: "#6ee7b7",
  cobraRabo: "#059669",
  comida: "#f472b6",
};

function desenhar(agora) {
  const lado = tela.width / CASAS;            // tamanho de uma casa em pixels
  ctx.clearRect(0, 0, tela.width, tela.height);

  // grade quadriculada bem discreta
  ctx.fillStyle = CORES.grade;
  for (let y = 0; y < CASAS; y++)
    for (let x = (y % 2); x < CASAS; x += 2)
      ctx.fillRect(x * lado, y * lado, lado, lado);

  // comida pulsando (seno do tempo → tamanho oscila suavemente)
  const pulso = 1 + 0.08 * Math.sin(agora / 180);
  ctx.fillStyle = CORES.comida;
  ctx.shadowColor = CORES.comida;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.arc((comida.x + 0.5) * lado, (comida.y + 0.5) * lado, lado * 0.32 * pulso, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // cobra: cor vai da cabeça (clara) ao rabo (escura); pedaços ligados por retângulos
  const n = cobra.length;
  for (let i = n - 1; i >= 0; i--) {
    const c = cobra[i];
    ctx.fillStyle = misturar(CORES.cobraCabeca, CORES.cobraRabo, n > 1 ? i / (n - 1) : 0);
    const m = lado * 0.1;                     // margem para os pedaços não grudarem nas bordas
    arredondado(c.x * lado + m, c.y * lado + m, lado - 2 * m, lado - 2 * m, lado * 0.3);
    if (i > 0) {
      // "ponte" do centro deste pedaço até o centro do anterior: o corpo fica contínuo
      const p = cobra[i - 1];
      const horizontal = c.y === p.y;
      const x = (Math.min(c.x, p.x) + 0.5) * lado, y = (Math.min(c.y, p.y) + 0.5) * lado;
      const largura = lado - 2 * m;
      if (horizontal) ctx.fillRect(x, y - largura / 2, lado, largura);
      else ctx.fillRect(x - largura / 2, y, largura, lado);
    }
  }

  // olhos na cabeça, olhando para a direção atual
  const cab = cobra[0], d = DIRECOES[direcao];
  const cx = (cab.x + 0.5) * lado, cy = (cab.y + 0.5) * lado;
  const lateral = { x: -d.y, y: d.x };          // vetor perpendicular à direção
  ctx.fillStyle = "#0b1020";
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + d.x * lado * 0.15 + lateral.x * s * lado * 0.18,
            cy + d.y * lado * 0.15 + lateral.y * s * lado * 0.18, lado * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
}

function arredondado(x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
  ctx.fill();
}

/** Mistura duas cores hex: t = 0 → a, t = 1 → b. */
function misturar(a, b, t) {
  const ca = parseInt(a.slice(1), 16), cb = parseInt(b.slice(1), 16);
  const canal = (c, s) => (c >> s) & 255;
  const mix = (s) => Math.round(canal(ca, s) + (canal(cb, s) - canal(ca, s)) * t);
  return `rgb(${mix(16)}, ${mix(8)}, ${mix(0)})`;
}

// ---------- game loop ----------
/*
 * requestAnimationFrame chama "laco" a cada quadro da tela (~60 vezes por segundo).
 * Somamos o tempo que passou em "acumulado" e damos um passo da lógica a cada passoMs.
 * Assim o jogo tem a MESMA velocidade em qualquer monitor (60 Hz, 120 Hz, 144 Hz...).
 */
let ultimo = performance.now(), acumulado = 0;
function laco(agora) {
  const dt = Math.min(agora - ultimo, 250);     // se a aba travou, não "pula" vários passos
  ultimo = agora;
  if (estado === "jogando") {
    acumulado += dt;
    while (acumulado >= passoMs && estado === "jogando") {
      acumulado -= passoMs;
      passo();
    }
  }
  desenhar(agora);
  requestAnimationFrame(laco);
}

// tela inicial: cobra parada no meio, esperando o "Jogar"
novoJogo();
estado = "parado";
aviso.classList.remove("escondido");
requestAnimationFrame(laco);
