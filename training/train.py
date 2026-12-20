"""Trains the two neural networks of the page and writes them to public/models, in half precision."""

import json
import math
import random
import re
import struct
import time
import unicodedata
from pathlib import Path

import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

from corpus import stories
from intents import exam_phrases, training_phrases

ROOT = Path(__file__).resolve().parent.parent
MODELS = ROOT / "public" / "models"
REFERENCE = ROOT / "src" / "app" / "testing" / "reference.json"

CONTEXT, WIDTH, HEADS, LAYERS, CHIPS = 72, 64, 4, 2, 8
BUCKETS, SENSE = 2048, 32
END = "<fim>"

torch.manual_seed(7)


# The storyteller: a small GPT.


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.norm1, self.norm2 = nn.LayerNorm(WIDTH), nn.LayerNorm(WIDTH)
        self.query = nn.Linear(WIDTH, WIDTH, bias=False)
        self.key = nn.Linear(WIDTH, WIDTH, bias=False)
        self.value = nn.Linear(WIDTH, WIDTH, bias=False)
        self.join = nn.Linear(WIDTH, WIDTH, bias=False)
        self.up = nn.Linear(WIDTH, 4 * WIDTH, bias=False)
        self.down = nn.Linear(4 * WIDTH, WIDTH, bias=False)

    def forward(self, x):
        b, t, _ = x.shape
        split = lambda y: y.view(b, t, HEADS, -1).transpose(1, 2)
        n = self.norm1(x)
        q, k, v = split(self.query(n)), split(self.key(n)), split(self.value(n))
        scores = q @ k.transpose(-2, -1) / math.sqrt(WIDTH / HEADS)
        scores = scores.masked_fill(torch.ones(t, t, dtype=torch.bool, device=x.device).triu(1), -math.inf)
        self.attention = scores.softmax(-1)
        x = x + self.join((self.attention @ v).transpose(1, 2).reshape(b, t, WIDTH))
        return x + self.down(F.relu(self.up(self.norm2(x))))


class Storyteller(nn.Module):
    def __init__(self, words: int):
        super().__init__()
        self.words = nn.Embedding(words, WIDTH)
        self.places = nn.Embedding(CONTEXT, WIDTH)
        self.blocks = nn.ModuleList(Block() for _ in range(LAYERS))
        self.norm = nn.LayerNorm(WIDTH)
        for p in self.parameters():
            if p.dim() > 1:
                nn.init.normal_(p, std=0.02)

    def forward(self, ids):
        x = self.words(ids) + self.places(torch.arange(ids.shape[1], device=ids.device))
        for block in self.blocks:
            x = block(x)
        return self.norm(x) @ self.words.weight.T


def encode(texts, index):
    rows = torch.full((len(texts), CONTEXT + 1), index[END])
    for row, text in zip(rows, texts):
        ids = [index[END], *(index[w] for w in text.split()), index[END]][: CONTEXT + 1]
        row[: len(ids)] = torch.tensor(ids)
    return rows


def train_storyteller():
    train, held_out = stories(60_000, seed=1), stories(400, seed=2)
    held_out = [text for text in held_out if text not in set(train)]
    vocabulary = [END, *sorted({w for text in train for w in text.split()})]
    # Words with the same beginning would share a chip, so they are shuffled first.
    random.Random(3).shuffle(shuffled := vocabulary[1:])
    vocabulary = [END, *shuffled]
    index = {w: i for i, w in enumerate(vocabulary)}
    data, exam = encode(train, index), encode(held_out, index)

    model = Storyteller(len(vocabulary))
    steps, batch = 3_000, 96
    optimizer = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=0.01)
    schedule = torch.optim.lr_scheduler.OneCycleLR(optimizer, 4e-3, total_steps=steps)
    started = time.time()
    for step in range(steps):
        rows = data[torch.randint(len(data), (batch,))]
        loss = F.cross_entropy(model(rows[:, :-1]).flatten(0, 1), rows[:, 1:].flatten())
        optimizer.zero_grad(); loss.backward()
        nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step(); schedule.step()
        if step % 500 == 0 or step == steps - 1:
            print(f"step {step} loss {loss.item():.3f} {time.time() - started:.0f}s", flush=True)
    for p in model.parameters():
        p.data = p.data.half().float()
    return model, vocabulary, index, held_out, exam


@torch.no_grad()
def accuracy(model, exam, end):
    logits, target = model(exam[:, :-1]), exam[:, 1:]
    real = (target != end)
    return ((logits.argmax(-1) == target) & real).sum().item() / real.sum().item()


def without_chips(model, chips):
    """Each chip keeps one row in every eight of each matrix, the way real cards spread data between memories."""
    import copy
    broken = copy.deepcopy(model)
    for p in broken.parameters():
        if p.dim() == 2:
            for chip in chips:
                p.data[chip::CHIPS] = 0
    return broken


@torch.no_grad()
def tell(model, vocabulary, index, start, words=45, seed=0):
    generator = torch.Generator().manual_seed(seed)
    ids = [index[END], *(index[w] for w in start.split())]
    for _ in range(words):
        odds = (model(torch.tensor([ids]))[0, -1] / 0.7).softmax(-1)
        ids.append(torch.multinomial(odds, 1, generator=generator).item())
        if ids[-1] == 0:
            break
    return " ".join(vocabulary[i] for i in ids[1:])


# Pino's ear: turns a phrase into an intent.


def features(text: str) -> list[int]:
    plain = unicodedata.normalize("NFD", text.lower()).encode("ascii", "ignore").decode()
    words = re.findall(r"[a-z0-9]+", plain)
    pieces = [f"w:{w}" for w in words] + [f"p:{a} {b}" for a, b in zip(words, words[1:])]
    for word in words:
        framed = f"<{word}>"
        pieces += [framed[i : i + 3] for i in range(len(framed) - 2)]
    return [fnv(piece) % BUCKETS for piece in pieces]


def fnv(text: str) -> int:
    value = 0x811C9DC5
    for byte in text.encode():
        value = ((value ^ byte) * 0x01000193) & 0xFFFFFFFF
    return value


def train_ear():
    pairs = training_phrases()
    intents = sorted({intent for _, intent in pairs})
    index = {intent: i for i, intent in enumerate(intents)}
    bags = [torch.tensor(features(text) or [0]) for text, _ in pairs]
    labels = torch.tensor([index[intent] for _, intent in pairs])
    # Every intent weighs the same, no matter how many phrases it has.
    chance = (1 / torch.bincount(labels).float())[labels]

    table = nn.EmbeddingBag(BUCKETS, SENSE, mode="mean")
    nn.init.normal_(table.weight, std=0.1)
    output = nn.Linear(SENSE, len(intents))
    optimizer = torch.optim.AdamW([*table.parameters(), *output.parameters()], lr=0.01, weight_decay=0.02)
    for step in range(2_500):
        chosen = torch.multinomial(chance, 128, replacement=True).tolist()
        # Dropping pieces teaches it to survive typos and unknown words.
        some = [bag[torch.rand(len(bag)) > 0.3] if len(bag) > 4 else bag for bag in (bags[i] for i in chosen)]
        some = [bag if len(bag) else torch.tensor([0]) for bag in some]
        starts = torch.tensor([0, *np.cumsum([len(bag) for bag in some])[:-1]])
        loss = F.cross_entropy(output(table(torch.cat(some), starts)), labels[chosen], label_smoothing=0.05)
        optimizer.zero_grad(); loss.backward(); optimizer.step()
    for p in [*table.parameters(), *output.parameters()]:
        p.data = p.data.half().float()

    @torch.no_grad()
    def understand(text):
        odds = output(table(torch.tensor(features(text) or [0]), torch.tensor([0])))[0].softmax(-1)
        return odds

    exam, right = exam_phrases(), 0
    for text, intent in exam:
        odds = understand(text)
        guess = intents[odds.argmax()]
        right += guess == intent
        if guess != intent:
            print(f"  wrong: {text!r} is {intent}, heard {guess} ({odds.max():.2f})")
    print(f"ear: {len(pairs)} phrases, {len(intents)} intents, {right}/{len(exam)} right in the exam")
    return table, output, intents, understand, right / len(exam), len(exam), len(pairs)


def save(name, tensors, extra):
    """One file with the numbers and one with the shape of each matrix."""
    MODELS.mkdir(parents=True, exist_ok=True)
    layout, start = [], 0
    with open(MODELS / f"{name}.bin", "wb") as file:
        for key, tensor in tensors:
            numbers = tensor.detach().numpy().astype("<f2")
            file.write(numbers.tobytes())
            layout.append({"name": key, "shape": list(numbers.shape), "start": start})
            start += numbers.size
    (MODELS / f"{name}.json").write_text(json.dumps({**extra, "tensors": layout}, ensure_ascii=False))
    print(name, start, "parameters")


def main():
    model, vocabulary, index, held_out, exam = train_storyteller()
    whole = accuracy(model, exam, index[END])
    print(f"accuracy {whole:.3f}")
    for chips in ([0], [3], [7], [0, 3], [1, 2, 5], [0, 2, 4, 6]):
        broken = without_chips(model, chips)
        print(f"without {chips}: accuracy {accuracy(broken, exam, index[END]):.3f} |", tell(broken, vocabulary, index, "era uma vez"))
    for seed in range(3):
        print("whole:", tell(model, vocabulary, index, "era uma vez", 70, seed))

    table, output, intents, understand, grade, exam_size, phrases = train_ear()

    save("storyteller", list(model.state_dict().items()), {
        "vocabulary": vocabulary, "context": CONTEXT, "width": WIDTH, "heads": HEADS, "layers": LAYERS,
        "stories": 60_000, "exam": held_out[:24],
    })
    save("ear", [("table", table.weight), ("weight", output.weight), ("bias", output.bias)], {
        "buckets": BUCKETS, "width": SENSE, "intents": intents, "phrases": phrases,
        "exam": {"right": round(grade * exam_size), "total": exam_size},
    })

    # The numbers that the TypeScript version has to reproduce.
    prompt = "era uma vez uma gata curiosa que morava no telhado . um dia ,"
    ids = torch.tensor([[index[END], *(index[w] for w in prompt.split())]])
    with torch.no_grad():
        logits = model(ids)[0, -1]
        attention = [block.attention[0, :, -1].tolist() for block in model.blocks]
        broken = without_chips(model, [3])(ids)[0, -1]
        phrase = "Por que a IA esqueceu as palavras?"
        heard = understand(phrase)
    REFERENCE.parent.mkdir(parents=True, exist_ok=True)
    REFERENCE.write_text(json.dumps({
        "prompt": prompt, "logits": logits.tolist(), "attention": attention, "withoutChip3": broken.tolist(),
        "phrase": phrase, "odds": heard.tolist(), "features": features(phrase),
    }))


if __name__ == "__main__":
    main()
