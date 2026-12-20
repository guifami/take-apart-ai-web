# Desmonte uma IA

Uma IA de verdade roda em uma placa 3D no seu navegador. Arranque uma peça e veja o que acontece com ela.

**[Abrir o site](https://guifami.github.io/take-apart-ai-web/)**

![A placa de vídeo em 3D com a carcaça fora, o robô Pino assustado e a história da IA travada na mesma palavra, no computador e no celular](docs/screen.jpg)

- **Arranque uma memória** e a IA perde um oitavo dos números que aprendeu. O acerto cai na hora e a história começa a travar na mesma palavra.
- **Arranque o dissipador** e a placa desliga sozinha, no meio da frase.
- **Abra o chip** e desligue as cabeças de atenção, uma por uma. As marcas no texto mostram para quais palavras a IA está olhando.
- **Escolha as próximas palavras** da história entre as cinco mais prováveis.
- **Converse com o Pino**, o robô que explica cada peça e obedece a pedidos como "arranca o dissipador" ou "apaga a luz".

## O que é real e o que é simulado

| Real, calculado no navegador | Simulado |
|---|---|
| O texto, as chances de cada palavra e a atenção | A temperatura e o desligamento |
| O estrago de cada memória arrancada | A energia, em watts |
| O acerto, medido com histórias que a IA nunca leu | A velocidade, em câmera lenta para dar tempo de ler |
| O assunto que o Pino entende em cada pergunta | A placa, que é um desenho e não um produto |

As respostas do Pino são textos prontos. A rede dele só escolhe qual usar.

## As duas redes neurais

| | A que escreve histórias | A que entende o Pino |
|---|---|---|
| Tipo | GPT com 2 camadas e 8 cabeças de atenção | Classificador de texto |
| Tamanho | 115.584 números | 67.120 números |
| Aprendeu com | 60.000 histórias geradas por `corpus.py` | 2.038 frases de `intents.py` |
| Resultado em textos que nunca leu | Acerta 80% das próximas palavras | Acerta 102 de 112 perguntas |
| Download | 231 KB | 134 KB |

Os números da primeira rede ficam espalhados pelas oito memórias, linha por linha, como em uma placa de verdade. Arrancar a memória 3 zera as linhas 3, 11, 19 e assim por diante em todas as matrizes. O que a IA escreve depois disso é o resultado da conta com esses zeros, sem nenhum texto preparado.

| Memórias arrancadas | Acerto |
|---|---|
| Nenhuma | 80% |
| Uma | de 52% a 68%, conforme a memória |
| Duas | de 22% a 46% |

## Arquitetura

```mermaid
flowchart LR
    subgraph app [src/app]
        Tela[App e features] --> Estado[state<br/>Workbench e Guide]
        Estado --> Dominio[domain<br/>redes, calor e textos do Pino]
        Estado --> Portas[[ports]]
        Tela --> Portas
        Adaptadores[infrastructure] -.implementam.-> Portas
    end
    Cena[src/scene<br/>Three.js] -.implementa Theater.-> Portas
    Adaptadores -->|baixa uma vez| Modelos[(public/models)]
    Treino[training<br/>PyTorch] ==>|gera| Modelos
    Treino ==>|números de referência| Testes[Testes]
    Testes --> Dominio
```

O domínio não conhece Angular, Three.js nem o navegador. A cena 3D entra pela porta `Theater`: sem ela, a página avisa e a IA continua funcionando pela lista de peças.

| Pasta | Conteúdo |
|---|---|
| `src/app/domain` | As duas redes em TypeScript, o calor da placa e o que o Pino sabe |
| `src/app/ports` | Contratos: origem dos modelos, palco, voz e compartilhamento |
| `src/app/infrastructure` | Implementações com HTTP e recursos do navegador |
| `src/app/state` | `Workbench`, a placa funcionando, e `Guide`, o Pino |
| `src/app/features` | Balão do Pino, história, medidores e lista de peças |
| `src/scene` | A placa, o estúdio e o robô em Three.js |
| `training` | Geração dos textos e treino das redes em Python |

### A cena

Nenhum modelo, foto ou textura foi baixado. Cada peça é geometria feita por código, e as trilhas, os rótulos e o silício do chip são desenhados em canvas. A luz vem de um estúdio virtual, com painéis que aparecem refletidos nos metais. O Three.js só é baixado depois que a página já abriu, e a qualidade diminui sozinha em computadores lentos.

## Tecnologias

| Tecnologia | Uso |
|---|---|
| Angular 21 | Componentes standalone, signals e detecção de mudanças sem Zone.js |
| Three.js | Placa, robô, luz, sombras e efeitos |
| TypeScript | Inferência das duas redes, sem biblioteca de IA |
| Python e PyTorch | Treino das redes |
| Vitest | Testes de unidade e de tela |
| Docker e nginx | Treino, build e entrega da página |
| GitHub Actions | Testes, build e publicação |

## Rodar

Com Docker:

```bash
docker compose up --build web
```

Abra http://localhost:8080.

Sem Docker, com Node 24:

```bash
npm ci
npm start
```

Abra http://localhost:4200.

Os modelos já estão no repositório. Para treinar de novo, o que leva alguns minutos:

```bash
docker compose run --rm training
```

## Testes

```bash
npm run test:ci
```

O comando falha se a cobertura de `src/app` ficar abaixo de 100% em instruções, ramos, funções ou linhas. Os testes também comparam a rede em TypeScript com os números que o PyTorch calculou, com e sem uma memória. A cena em `src/scene` fica fora dessa conta, porque precisa de uma placa de vídeo para rodar.
