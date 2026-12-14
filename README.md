# Cobrinha: um jogo do zero em JavaScript puro

### ▶ [Jogar agora](https://tolonio.github.io/jogo-da-cobrinha/)

<p align="center">
  <img src="imagens/jogo.png" alt="Tela do jogo da cobrinha" width="380">
</p>

O clássico jogo da cobrinha em **três arquivos e zero bibliotecas**: `index.html`, `estilo.css` e `jogo.js`, com cerca de 300 linhas comentadas. Funciona no computador (setas ou WASD) e no celular (deslizando o dedo ou pelo direcional na tela).

Este README explica **como um jogo funciona por dentro**: a grade, o *game loop*, os controles e as colisões.

---

## 1. O mundo é uma grade

O tabuleiro tem 20 × 20 casas, e a cobra é só uma **lista de casas**, com a cabeça na posição 0:

```js
cobra = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
//          cabeça             corpo            rabo
```

Nada de pixels na lógica: tudo é contado em casas. Só na hora de desenhar multiplicamos pelo tamanho de cada casa (`lado = tela.width / CASAS`).

## 2. Como a cobra anda

A cobra **não move cada pedaço**. A cada passo ela ganha uma cabeça nova na frente e perde o rabo:

```js
const cabeca = { x: cobra[0].x + d.x, y: cobra[0].y + d.y };
cobra.unshift(cabeca);      // cabeça nova na frente...
if (comeu) {
  pontos += 1;              // ...e se comeu, o rabo FICA: a cobra cresce
} else {
  cobra.pop();              // ...senão, o rabo sai
}
```

Crescer é simplesmente **não apagar o rabo** naquele passo.

## 3. O game loop: desenho e lógica em ritmos diferentes

```js
function laco(agora) {
  acumulado += agora - ultimo;
  while (acumulado >= passoMs) {   // a lógica anda a cada passoMs (140 ms no começo)
    acumulado -= passoMs;
    passo();
  }
  desenhar(agora);                 // o desenho acontece a cada quadro da tela (~60×/s)
  requestAnimationFrame(laco);
}
```

Por que separar os dois?
- O `requestAnimationFrame` roda na taxa do monitor: 60 Hz num, 144 Hz noutro. Se a cobra andasse uma casa por quadro, ela seria **2,4× mais rápida** num monitor gamer.
- Com o acumulador, a cobra anda **no mesmo ritmo em qualquer tela**, e o desenho continua suave (a comida pulsando, por exemplo).
- `passoMs` diminui 3 ms a cada comida, e o jogo vai acelerando até o limite de 60 ms.

## 4. Controles: por que uma fila de direções?

O jeito ingênuo é `direcao = teclaApertada`. Ele tem dois bugs clássicos:
1. **Curva perdida:** se você aperta ↑ e → muito rápido (dentro do mesmo passo), só o → vale.
2. **Suicídio:** indo para a ←, apertar ↑ e → rapidamente faz a cobra virar direto para a direita, para dentro dela mesma, mesmo que a meia-volta seja proibida.

A solução é uma **fila**: cada tecla vira um passo, e cada uma é validada contra a **anterior da fila**, e não contra a direção atual:

```js
function virar(nova) {
  const ultima = filaDirecoes.length ? filaDirecoes.at(-1) : direcao;
  if (nova === ultima || nova === OPOSTA[ultima]) return;   // repetida ou meia-volta
  if (filaDirecoes.length < 3) filaDirecoes.push(nova);
}
```

No celular, o deslize compara onde o dedo tocou e onde soltou. O maior deslocamento (horizontal ou vertical) decide a direção.

## 5. Colisões (e um detalhe que muita gente erra)

```js
const foraDaGrade = cabeca.x < 0 || cabeca.y < 0 || cabeca.x >= CASAS || cabeca.y >= CASAS;
const corpo = comeu ? cobra : cobra.slice(0, -1);     // ← o detalhe
const mordeu = corpo.some((c) => c.x === cabeca.x && c.y === cabeca.y);
```

**O detalhe:** a cabeça **pode** entrar na casa onde está o rabo, porque o rabo sai do lugar nesse mesmo passo. Sem o `slice(0, -1)`, a cobra morreria "mordendo" um rabo que nem está mais lá. A exceção é quando ela come: aí o rabo fica, e a colisão vale.

## 6. Onde nasce a comida

```js
const livres = todasAsCasas.filter((c) => !ocupada(c));
return livres[Math.floor(Math.random() * livres.length)];
```

O jeito comum é "sortear uma casa qualquer e repetir até cair numa livre". Com a cobra enorme, isso pode ficar sorteando por muito tempo. Sortear **direto entre as livres** é sempre rápido, até quando sobra uma única casa.

## 7. Detalhes de acabamento
- **Recorde salvo** no `localStorage` do navegador, dentro de `try/catch`. Em aba anônima ele pode falhar, e o jogo funciona igual.
- **Pausa automática** quando você troca de aba (`visibilitychange`).
- **Nitidez em celular:** o canvas é desenhado com 2× a resolução quando a tela tem alta densidade de pixels.
- **Comida pulsando:** o tamanho varia com `1 + 0,08·sen(tempo)`, um movimento suave e periódico.
- **Corpo em degradê:** a cor de cada pedaço é uma mistura entre a cor da cabeça e a do rabo, proporcional à posição.

---

## Testes

A lógica foi testada no Chrome com um script que joga sozinho e confere:

```
PASSOU anda uma casa e mantém o tamanho
PASSOU ignora meia-volta (esquerda indo para a direita)
PASSOU fila: primeiro sobe
PASSOU fila: depois vira à esquerda
PASSOU come, cresce e pontua
PASSOU comida nova nasce fora da cobra
PASSOU acelera depois de comer
PASSOU morre ao bater na parede
PASSOU morre ao morder o próprio corpo
PASSOU pode entrar na casa que o rabo está deixando
PASSOU acha a única casa livre
```

## Rodar no seu computador

Não precisa instalar nada: baixe os arquivos e abra o `index.html` no navegador.

```bash
git clone https://github.com/Tolonio/jogo-da-cobrinha.git
```

## Ideias para mexer no código
1. **Paredes que teletransportam:** em vez de morrer na borda, aparecer do outro lado. *(Dica: `(x + CASAS) % CASAS`.)*
2. **Obstáculos:** pedras fixas no tabuleiro. Elas entram na checagem de colisão e no sorteio da comida.
3. **Comida especial:** uma fruta dourada que vale 5 pontos e some depois de alguns segundos.
4. **Dois jogadores** no mesmo teclado: uma cobra com as setas e outra com WASD.

---

Licença MIT.
