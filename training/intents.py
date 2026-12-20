"""What people ask Pino, with the intent of each phrase. The agent learns from PHRASES and is graded with the exam."""

PARTS = {
    "board": ["a placa", "a placa de vídeo", "a placa verde", "o circuito", "a placa de circuito", "essas trilhas", "a gpu inteira"],
    "fans": ["as ventoinhas", "a ventoinha", "o ventilador", "os ventiladores", "o cooler", "as hélices", "a fan"],
    "heatsink": ["o dissipador", "o dissipador de calor", "as aletas", "os tubos de cobre", "o heatsink", "esse metal com cobre", "o radiador"],
    "memory": ["a memória", "as memórias", "os chips de memória", "uma memória", "a vram", "os quadradinhos pretos", "a ram"],
    "chip": ["o chip", "o processador", "o chip do meio", "o cérebro", "o silício", "a gpu", "esse quadrado brilhante"],
    "power": ["os reguladores", "os reguladores de energia", "as bobinas", "os capacitores", "o vrm", "a parte da energia", "as fases de energia"],
    "cable": ["o cabo", "o cabo de energia", "a tomada", "o fio", "o conector de energia", "a alimentação", "o plugue"],
    "shroud": ["a carcaça", "a tampa", "a capa", "a proteção", "a moldura", "o acabamento", "a cobertura"],
}
EXPLAIN = [
    "o que é {}", "para que serve {}", "explica {}", "como funciona {}", "me fala sobre {}", "o que {} faz",
    "qual a função de {}", "mostra {}", "me mostra {}", "por que tem {}", "quero ver {}", "e {}", "fala de {}", "{}",
    "quero entender {}", "onde fica {}",
]
REMOVE = [
    "arranca {}", "tira {}", "remove {}", "puxa {} para fora", "quero tirar {}", "desmonta {}", "arranque {}",
    "e se eu tirar {}", "o que acontece se eu arrancar {}", "quebra {}", "retira {}", "pode arrancar {}", "desliga {}",
    "como fica sem {}", "dá para viver sem {}", "joga fora {}",
]

PHRASES = {
    "hello": ["oi", "olá", "oi pino", "bom dia", "boa tarde", "boa noite", "e aí", "opa", "fala pino", "hey", "oi tudo bem", "salve"],
    "how-are-you": ["tudo bem", "como você está", "como vai", "tá tudo certo", "você está feliz", "como você se sente", "está com medo", "tá gostando"],
    "who-are-you": [
        "quem é você", "qual seu nome", "você é um robô", "como você se chama", "o que você é", "se apresenta", "fala de você",
        "por que pino", "de onde vem seu nome", "você é fofo", "que robô é esse", "quem está falando",
    ],
    "how-you-work": [
        "como você funciona", "você é uma ia", "você é de verdade", "você usa chatgpt", "como você entende o que eu falo",
        "você é inteligente", "você pensa", "quem responde aqui", "você é um chatbot", "como você sabe disso", "que modelo você usa",
        "você entende português", "como funciona o agente", "você é uma rede neural",
    ],
    "what-can-you-do": [
        "o que você faz", "ajuda", "me ajuda", "o que eu posso fazer", "o que posso perguntar", "como uso isso", "por onde começo",
        "quais são os comandos", "não sei o que fazer", "como brinco com isso", "me dá uma ideia", "e agora", "estou perdido",
    ],
    "thanks": ["obrigado", "obrigada", "valeu", "muito obrigado", "brigado pino", "agradeço", "show valeu"],
    "compliment": [
        "que legal", "muito bom", "adorei", "amei", "ficou incrível", "que fofo", "que lindo", "sensacional", "parabéns", "top demais",
        "muito massa", "você é demais", "que projeto bonito",
    ],
    "bye": ["tchau", "até mais", "adeus", "falou", "vou embora", "até logo", "fui"],
    "joke": ["conta uma piada", "me faz rir", "fala algo engraçado", "sabe alguma piada", "uma piada de ia", "diz uma coisa engraçada"],
    "next-word": [
        "como a ia escreve", "como ela escolhe a palavra", "como escolhe a próxima palavra", "o que são essas barras",
        "o que são essas porcentagens", "por que tem várias opções", "como gera o texto", "ela entende o que escreve",
        "como funciona a probabilidade", "o que é a chance de cada palavra", "ela adivinha as palavras", "como a ia fala",
    ],
    "token": ["o que é um token", "o que são tokens", "token é uma palavra", "quantos tokens tem", "como o texto vira número", "como a ia lê o texto"],
    "attention": [
        "o que é atenção", "o que são as cabeças de atenção", "como funciona a atenção", "o que são essas linhas entre as palavras",
        "o que é um transformer", "explica o transformer", "como ela lembra do começo", "o que é uma cabeça", "para onde ela olha",
        "o que são os núcleos", "desligar uma cabeça", "o que é camada",
    ],
    "weights": [
        "o que são pesos", "o que são parâmetros", "quantos parâmetros tem", "o que fica guardado na memória", "o que tem dentro da memória",
        "onde fica o conhecimento", "onde a ia guarda o que sabe", "como ela lembra das coisas", "por que esqueceu as palavras",
        "por que ela esqueceu", "onde ficam as palavras",
    ],
    "training": [
        "como ela foi treinada", "como a ia aprendeu", "com que dados treinou", "quanto tempo levou o treino", "como se treina uma ia",
        "o que ela leu para aprender", "ela aprende comigo", "quantas histórias ela leu", "ela está aprendendo agora", "quem ensinou a ia",
    ],
    "nonsense": [
        "por que ela fala besteira", "por que o texto ficou estranho", "por que não faz sentido", "ela ficou louca", "por que errou",
        "o texto está errado", "o que é alucinação", "por que a ia inventa coisas", "ela ficou burra", "por que repete palavras",
        "está escrevendo tudo errado",
    ],
    "size": [
        "qual o tamanho da ia", "ela é igual ao chatgpt", "é grande ou pequena", "quantas palavras ela conhece", "por que só conta historinha",
        "ela sabe responder perguntas", "compara com o chatgpt", "cabe no celular", "as ias grandes são assim", "por que é tão pequena",
        "quantas placas o chatgpt usa",
    ],
    "real": [
        "isso é real", "é de verdade", "o que é simulado", "a ia está rodando mesmo", "isso é animação", "é tudo fingimento",
        "a placa existe", "é uma placa de verdade", "o texto é gravado", "está rodando no meu computador", "a temperatura é real",
        "isso é fake", "onde está rodando",
    ],
    "temperature": [
        "por que esquentou", "por que está quente", "qual a temperatura", "por que a temperatura sobe", "qual o limite de calor",
        "vai pegar fogo", "por que desligou", "por que a ia esquenta", "o que acontece se esquentar demais", "está pegando fogo",
        "por que ela apagou", "quantos graus aguenta",
    ],
    "speed": [
        "por que ficou lenta", "por que está devagar", "o que são palavras por segundo", "como deixar mais rápido", "qual a velocidade",
        "por que ela escreve devagar", "dá para acelerar", "por que a velocidade caiu", "está travando",
    ],
    "accuracy": [
        "o que é o acerto", "o que significa essa porcentagem de acerto", "como mede o acerto", "por que o acerto caiu",
        "o que é acertar", "como sabe se a ia é boa", "qual a nota dela", "como avaliar uma ia",
    ],
    "energy": [
        "quanto gasta de energia", "quantos watts", "a ia gasta muita luz", "qual o consumo", "quanto custa na conta de luz",
        "a ia gasta água", "a ia faz mal ao planeta", "quanta energia usa", "gasta muito",
    ],
    "author": [
        "quem fez isso", "quem criou você", "quem é o autor", "quem desenvolveu", "quem é seu criador", "de quem é esse projeto",
        "quem programou", "quem é o guilherme", "como falo com o autor", "quem te fez",
    ],
    "technology": [
        "como foi feito", "que tecnologias usa", "com o que foi feito", "que linguagem é essa", "usa three.js", "como fez o 3d",
        "é angular", "qual a stack", "como desenhou a placa", "usa webgl", "isso é unity", "que framework usou", "tem backend",
        "como funciona o projeto", "como o site funciona",
    ],
    "code": [
        "onde está o código", "tem no github", "o código é aberto", "posso ver o código", "link do repositório", "posso copiar",
        "como rodo no meu computador", "quero ver o fonte",
    ],
    "privacy": [
        "você guarda o que eu falo", "meus dados estão seguros", "isso vai para algum servidor", "você está me gravando",
        "para onde vai a minha pergunta", "é privado", "funciona sem internet", "alguém lê isso",
    ],
    "restore": [
        "conserta tudo", "monta de novo", "põe tudo de volta", "coloca as peças de volta", "recomeçar", "reinicia", "arruma a placa",
        "volta ao normal", "desfaz", "devolve a peça", "remonta", "conserta a ia", "põe de volta", "reseta",
    ],
    "explode": [
        "separa as peças", "abre a placa", "explode a placa", "mostra por dentro", "quero ver por dentro", "abre tudo", "afasta as peças",
        "vista explodida", "mostra as camadas",
    ],
    "assemble": ["fecha a placa", "junta as peças", "fecha tudo", "mostra montada", "quero ver montada", "encaixa as peças", "junta tudo"],
    "lights-off": [
        "apaga a luz", "apaga as luzes", "deixa escuro", "modo noturno", "modo escuro", "quero ver brilhando", "desliga a luz", "fica de noite",
    ],
    "lights-on": ["acende a luz", "liga a luz", "acende as luzes", "deixa claro", "modo claro", "está muito escuro", "volta a luz", "fica de dia"],
    "tour": [
        "me mostra tudo", "faz um tour", "quero um passeio", "explica tudo", "começa a visita", "me apresenta as peças",
        "explica cada peça", "passo a passo", "conta tudo desde o começo", "me guia", "explica o projeto",
    ],
    "photo": [
        "tira uma foto", "quero compartilhar", "como compartilho", "salva a imagem", "quero postar", "manda para os amigos",
        "compartilhar no linkedin", "baixar imagem", "tira um print",
    ],
    "unknown": [
        "qual a capital da frança", "me passa uma receita de bolo", "quem ganhou o jogo ontem", "que horas são", "vai chover amanhã",
        "quanto é dois mais dois", "escreve um poema", "traduz para inglês", "qual o sentido da vida", "me indica um filme",
        "quem é o presidente", "qual o preço do dólar", "toca uma música", "como emagrecer", "onde compro um carro", "me conta da sua família",
        "faz meu trabalho da escola", "qual seu time", "quantos anos tem a terra", "como faço café", "gosto de pizza", "meu cachorro morreu",
        "qual o melhor celular", "como investir dinheiro", "asdf", "kkkkk", "blá blá blá", "xyz", "banana", "hum", "sei lá",
        "me recomenda um livro", "quero viajar", "qual a raiz de nove", "quem descobriu o brasil",
    ],
}

EXAM = {
    "hello": ["oii", "olá pino", "bom dia pino"],
    "who-are-you": ["qual é o seu nome", "e você quem é", "por que você se chama pino"],
    "how-you-work": ["você é uma inteligência artificial", "como você consegue me entender", "você roda no chatgpt"],
    "what-can-you-do": ["o que dá para fazer aqui", "preciso de ajuda", "como eu uso"],
    "thanks": ["valeu pino", "muito obrigada"],
    "compliment": ["ficou muito legal", "que coisa linda"],
    "joke": ["você sabe contar piada", "fala uma piada"],
    "next-word": ["como ela decide a palavra seguinte", "para que servem as barrinhas", "como a ia gera as frases"],
    "token": ["me explica o que é token", "o texto vira números como"],
    "attention": ["para que serve a atenção", "como um transformer funciona", "o que faz uma cabeça de atenção"],
    "weights": ["o que é um parâmetro", "quantos pesos ela tem", "por que ela esqueceu essas palavras"],
    "training": ["como foi o treinamento", "de onde ela aprendeu essas histórias", "ela vai aprendendo com a conversa"],
    "nonsense": ["por que ela está falando coisa sem sentido", "o texto ficou maluco", "por que a ia alucina"],
    "size": ["ela é do tamanho do chatgpt", "quantas palavras ela sabe", "por que ela só sabe contar histórias"],
    "real": ["isso aqui é de verdade mesmo", "a rede neural roda mesmo aqui", "qual parte é simulada"],
    "temperature": ["por que a placa esquenta tanto", "por que ela desligou sozinha", "até quantos graus ela aguenta"],
    "speed": ["por que ela está tão lenta", "como faço para ficar mais rápida"],
    "accuracy": ["o que quer dizer acerto", "por que a nota dela caiu"],
    "energy": ["quantos watts ela gasta", "ia consome muita energia"],
    "author": ["quem foi que fez esse site", "quem é o criador disso"],
    "technology": ["quais tecnologias foram usadas", "como você fez esse 3d", "foi feito em angular"],
    "code": ["me passa o link do github", "dá para ver o código fonte"],
    "privacy": ["o que eu escrevo é enviado para onde", "você guarda minhas perguntas"],
    "restore": ["coloca tudo no lugar", "monta tudo de novo", "volta tudo ao normal"],
    "explode": ["quero ver as peças separadas", "abre a placa para eu ver"],
    "assemble": ["fecha essa placa", "junta todas as peças"],
    "lights-off": ["pode apagar a luz", "quero ver no escuro"],
    "lights-on": ["pode acender a luz", "liga as luzes de novo"],
    "tour": ["me explica cada detalhe", "quero fazer o passeio", "mostra tudo do começo"],
    "photo": ["quero postar no linkedin", "salva uma foto"],
    "explain-fans": ["por que a placa tem ventoinhas", "esses ventiladores servem para quê"],
    "explain-heatsink": ["esses tubos de cobre são o quê", "o dissipador serve para quê"],
    "explain-memory": ["o que tem nesses chips de memória", "me explica a memória"],
    "explain-chip": ["o que esse chip do meio faz", "me fala do processador"],
    "explain-power": ["para que servem essas bobinas", "o que são esses capacitores"],
    "explain-board": ["me explica a placa de circuito", "o que é essa placa"],
    "explain-shroud": ["a carcaça serve para alguma coisa", "para que essa tampa"],
    "explain-cable": ["esse cabo é para quê", "o que é esse conector de energia"],
    "remove-fans": ["tira as duas ventoinhas", "o que acontece sem a ventoinha"],
    "remove-heatsink": ["arranca esse dissipador", "e se tirar o dissipador"],
    "remove-memory": ["arranca uma memória aí", "quero arrancar a memória 3", "tira mais uma memória"],
    "remove-chip": ["tira o chip", "e se eu arrancar o processador"],
    "remove-power": ["arranca os reguladores", "tira as bobinas da placa"],
    "remove-cable": ["puxa o cabo da tomada", "tira da tomada"],
    "remove-shroud": ["tira essa carcaça", "arranca a tampa fora"],
    "unknown": ["qual a capital da itália", "me ensina a fazer pão", "quem venceu a copa", "vai fazer sol hoje", "recomenda uma série", "qwerty"],
}


def training_phrases() -> list[tuple[str, str]]:
    pairs = [(text, intent) for intent, texts in PHRASES.items() for text in texts]
    for part, names in PARTS.items():
        pairs += [(form.format(name), f"explain-{part}") for form in EXPLAIN for name in names]
        if part != "board":
            pairs += [(form.format(name), f"remove-{part}") for form in REMOVE for name in names]
    return pairs


def exam_phrases() -> list[tuple[str, str]]:
    return [(text, intent) for intent, texts in EXAM.items() for text in texts]
