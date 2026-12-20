"""Writes the little stories that the model learns from. Every word, comma and full stop is one token."""

import random

# (a / o, name, feminine?)
HEROES = [
    ("a", "gata", True), ("o", "cachorro", False), ("o", "robô", False), ("a", "coruja", True),
    ("o", "sapo", False), ("a", "raposa", True), ("o", "pato", False), ("a", "menina", True),
    ("o", "menino", False), ("a", "abelha", True), ("o", "dragão", False), ("a", "tartaruga", True),
]
TRAITS = [
    ("curioso", "curiosa"), ("pequeno", "pequena"), ("corajoso", "corajosa"), ("preguiçoso", "preguiçosa"),
    ("esperto", "esperta"), ("teimoso", "teimosa"), ("faminto", "faminta"),
]
HOMES = [
    "na floresta", "no telhado", "no jardim", "na biblioteca", "no museu", "perto do rio", "em uma nuvem", "na lua",
]
# What the hero wants, what goes wrong and how it ends. {p} is ele or ela, {a} is the vowel of the gender.
PLOTS = [
    ("ver as estrelas", "as nuvens cobriram o céu",
     ["{p} esperou o vento , e o céu ficou limpo", "{p} subiu mais alto e viu todas as estrelas"]),
    ("provar um bolo", "o bolo estava muito quente",
     ["{p} soprou devagar até o bolo esfriar", "{p} dividiu o bolo com os amigos"]),
    ("achar um tesouro", "o mapa estava rasgado",
     ["{p} colou o mapa e achou o tesouro", "{p} seguiu o rio e achou uma chave dourada"]),
    ("aprender a voar", "o vento era muito forte",
     ["{p} abriu os braços e voou bem devagar", "{p} fez um balão com papel e voou"]),
    ("consertar um relógio", "faltava uma peça",
     ["{p} usou um botão no lugar da peça", "{p} procurou na gaveta e achou a peça"]),
    ("fazer um amigo", "todos estavam dormindo",
     ["{p} cantou baixinho , e alguém acordou", "{p} deixou uma carta em cada porta"]),
    ("atravessar o rio", "a ponte tinha caído",
     ["{p} fez um barco com folhas", "{p} pulou de pedra em pedra"]),
    ("ler um livro", "a luz acabou",
     ["{p} acendeu uma vela e leu a noite toda", "{p} pediu ajuda aos vagalumes"]),
]
FEELINGS = [("feliz", "feliz"), ("cansado", "cansada"), ("orgulhoso", "orgulhosa"), ("tranquilo", "tranquila")]
SAYINGS = [
    "quem tenta aprende", "amanhã tem mais", "juntos é mais fácil", "o segredo é ter calma", "foi por pouco",
]


def story(rng: random.Random) -> str:
    article, name, feminine = rng.choice(HEROES)
    pick = lambda pair: pair[1] if feminine else pair[0]
    pronoun = "ela" if feminine else "ele"
    one = "uma" if feminine else "um"
    trait, home = pick(rng.choice(TRAITS)), rng.choice(HOMES)
    wish, problem, endings = rng.choice(PLOTS)
    other_article, other, _ = rng.choice([hero for hero in HEROES if hero[1] != name])

    opening = rng.choice([
        f"era uma vez {one} {name} {trait} que morava {home} .",
        f"{article} {name} {trait} morava {home} .",
        f"{home} morava {one} {name} muito {trait} .",
    ])
    desire = rng.choice([
        f"um dia , {pronoun} quis {wish} .",
        f"{pronoun} sonhava em {wish} .",
        f"numa noite , {article} {name} saiu de casa para {wish} .",
    ])
    trouble = rng.choice([f"mas {problem} .", f"só que {problem} ."])
    solution = rng.choice(["então", "mesmo assim ,", "sem medo ,"]) + " " + rng.choice(endings).format(p=pronoun) + " ."
    friend = rng.choice([
        f"{other_article} {other} viu tudo e disse : {rng.choice(SAYINGS)} .",
        f"{other_article} {other} bateu palmas .",
        "",
    ])
    ending = rng.choice([
        f"no fim , {article} {name} voltou para casa {pick(rng.choice(FEELINGS))} .",
        f"no fim , {pronoun} dormiu {pick(rng.choice(FEELINGS))} .",
    ])
    return " ".join(part for part in (opening, desire, trouble, solution, friend, ending) if part)


def stories(count: int, seed: int) -> list[str]:
    rng = random.Random(seed)
    return [story(rng) for _ in range(count)]


if __name__ == "__main__":
    for text in stories(5, seed=7):
        print(text, "\n")
    words = {word for text in stories(20_000, seed=1) for word in text.split()}
    longest = max(len(text.split()) for text in stories(20_000, seed=1))
    print(len(words), "words; longest story has", longest, "tokens")
