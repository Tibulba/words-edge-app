"""
Expands the Words Edge category dictionary from WordNet.

    python3 -m venv .venv && .venv/bin/pip install nltk
    .venv/bin/python scripts/build-wordnet-dictionary.py

Writes src/game/wordnet.js. The output is committed, so you only need the
toolchain to regenerate it.

Why WordNet rather than a model: the category prompts ("An Animal", "Fruit")
are membership questions, and WordNet is a complete hand-built taxonomy. A
walk down the hyponym tree from `animal.n.01` is exhaustive and cannot
hallucinate, where an LLM samples an opinion, costs money per word, and has
to be re-asked forever. Seven of the ten categories are answerable this way
for nothing.

This only widens what the game ACCEPTS. Cards are still dealt from the
curated `commonWordsMap` lists in words.js, so puzzle quality is unaffected
by the long tail arriving here — nobody is asked to guess "abramis brama".
"""

import json
import re
from pathlib import Path

from nltk.corpus import brown
from nltk.corpus import wordnet as wn

OUT = Path(__file__).resolve().parent.parent / "src" / "game" / "wordnet.js"

# Prompt value -> WordNet roots. Every hyponym beneath these is a member.
ROOTS = {
    "Animals": ["animal.n.01"],
    "Fruit": ["edible_fruit.n.01", "fruit.n.01"],
    "Vegetables": ["vegetable.n.01"],
    "Food": ["food.n.01", "food.n.02", "beverage.n.01", "dish.n.02"],
    "Clothing": ["clothing.n.01", "footwear.n.02", "accessory.n.01", "headdress.n.01"],
    "Sports": ["sport.n.01", "athletic_game.n.01", "sports_equipment.n.01"],
    # person.n.01 would drag in every kind of person — "abandoned infant",
    # "victim", "stranger" — none of which are jobs. worker + professional
    # keeps 1.6k real occupations and none of that.
    "Jobs": ["worker.n.01", "professional.n.01"],
    # the app's wider deck (see src/game/more.js for the curated side)
    "Instruments": ["musical_instrument.n.01"],
    "Body": ["body_part.n.01"],
    "Flowers": ["flower.n.01"],
    "Tools": ["tool.n.01"],
    "Furniture": ["furniture.n.01"],
    "Vehicles": ["vehicle.n.01"],
    "Desserts": ["dessert.n.01", "baked_goods.n.01", "candy.n.01"],
    "Drinks": ["beverage.n.01"],
    "Weather": ["atmospheric_phenomenon.n.01", "weather.n.01"],
    "Kitchen": ["kitchen_utensil.n.01", "cooking_utensil.n.01", "tableware.n.01", "kitchen_appliance.n.01"],
    "Insects": ["insect.n.01", "arachnid.n.01"],
    "Birds": ["bird.n.01"],
    "Fish": ["fish.n.01"],
    "Trees": ["tree.n.01"],
    "Dogs": ["dog.n.01"],
    "Colours": ["chromatic_color.n.01", "achromatic_color.n.01"],
    "Metals": ["metal.n.01"],
    "Gems": ["gem.n.02"],
    "Toys": ["plaything.n.01"],
    "Games": ["game.n.01"],
    "Boats": ["vessel.n.02"],
    "Buildings": ["building.n.01"],
    "Rooms": ["room.n.01"],
    "Herbs": ["herb.n.02", "spice.n.02"],
    "Cheese": ["cheese.n.01"],
    "Bread": ["bread.n.01", "pasta.n.02"],
    "Dances": ["dance.n.01"],
    "Fabrics": ["fabric.n.01"],
    "Space": ["celestial_body.n.01"],
    "Weapons": ["weapon.n.01"],
    "Appliances": ["home_appliance.n.01"],
    "Shoes": ["footwear.n.02"],
    "Hats": ["headdress.n.01"],
    "Seafood": ["seafood.n.01", "shellfish.n.01"],
    "Reptiles": ["reptile.n.01", "amphibian.n.03"],
    "Mammals": ["mammal.n.01"],
    "Emotions": ["feeling.n.01"],
    "Diseases": ["disease.n.01"],
    "Currencies": ["monetary_unit.n.01"],
    "Languages": ["natural_language.n.01"],
    "Sciences": ["science.n.01"],
}

# Deliberately not generated. Kept here so the next person doesn't rediscover
# these the hard way.
SKIPPED = {
    "Countries": "WordNet has ~60 hyponyms of country.n.02 and they are kinds "
                 "of country ('african nation', 'ally'), not the 195 actual "
                 "names. The hand list in words.js is strictly better.",
    "School": "school.n.01 yields schools (academy, boarding school), not the "
              "school-ADJACENT things the prompt wants (pencil, desk, homework). "
              "Wrong semantics, not merely thin.",
    "Office": "Same failure as School: office.n.01 gives kinds of office "
              "('box office', 'central office'), not desks and staplers.",
}

WORD_OK = re.compile(r"^[a-z][a-z '-]*[a-z]$")

# Longest single word worth keeping. Past this it is taxonomy, not vocabulary
# ("acanthopterygian", "accipitriformes").
MAX_WORD_LEN = 14


def common_vocabulary():
    """Words attested in the Brown corpus — a cheap 'is this real English' test."""
    return {w.lower() for w in brown.words() if w.isalpha()}


def worth_keeping(word, common):
    """
    Multi-word lemmas are 64% of the raw payload and almost all of it is Latin
    binomials ("abramis brama", "acanthophis antarcticus") that no player will
    ever type. Keep a two-word term only when both halves are ordinary English,
    which preserves "polar bear" and "ice cream" while dropping the taxonomy.
    Three-word terms are all obscure, and the common ones ("great white shark")
    are already curated in words.js.
    """
    parts = word.split()
    if len(parts) == 1:
        return len(word) <= MAX_WORD_LEN
    if len(parts) == 2:
        return all(p in common for p in parts)
    return False


def members(roots, common):
    """Every lemma at or beneath the given synsets."""
    synsets = set()
    for name in roots:
        s = wn.synset(name)
        synsets.add(s)
        synsets.update(s.closure(lambda x: x.hyponyms()))

    words = set()
    for s in synsets:
        for lemma in s.lemmas():
            w = lemma.name().replace("_", " ").lower().strip()
            # Drop initialisms and stray single letters; keep multi-word terms,
            # they are legitimate answers even if never dealt as targets.
            if len(w) >= 3 and WORD_OK.match(w) and worth_keeping(w, common):
                words.add(w)
    return words


def existing_from_words_js():
    """The hand-curated lists, so the generated file only carries new words."""
    src = (OUT.parent / "words.js").read_text()
    block = src.split("export const rawData = {", 1)[1].split("};", 1)[0]
    out = {}
    for cat, blob in re.findall(r'"([^"]+)":\s*"((?:[^"\\]|\\.)*)"', block):
        out[cat] = {w.strip().lower() for w in blob.split(",") if w.strip()}
    return out


def main():
    common = common_vocabulary()
    hand = existing_from_words_js()
    generated, report = {}, []

    for cat, roots in ROOTS.items():
        found = members(roots, common)
        already = hand.get(cat, set())
        new = sorted(found - already)
        generated[cat] = new
        report.append((cat, len(already), len(found), len(new)))

    body = ",\n".join(
        '    %s: %s' % (json.dumps(cat), json.dumps(",".join(words)))
        for cat, words in sorted(generated.items())
    )

    skipped_doc = "\n".join(" * %s: %s" % (k, v) for k, v in SKIPPED.items())

    OUT.write_text(
        "// GENERATED by scripts/build-wordnet-dictionary.py — do not edit by hand.\n"
        "//\n"
        "// Category members harvested from the WordNet hyponym tree, holding only\n"
        "// words the curated lists in words.js don't already have. Merged in at\n"
        "// index time, so this widens what the game accepts without touching what\n"
        "// it asks: cards are still dealt from commonWordsMap.\n"
        "//\n"
        "/*\n * Not generated, and why:\n%s\n */\n\n"
        "export const wordnetCategories = {\n%s\n};\n" % (skipped_doc, body)
    )

    print("%-12s %8s %8s %8s" % ("category", "curated", "wordnet", "added"))
    for cat, a, f, n in sorted(report):
        print("%-12s %8d %8d %8d" % (cat, a, f, n))
    print("\ntotal added: %d" % sum(r[3] for r in report))
    print("wrote %s (%.1f kB)" % (OUT.name, OUT.stat().st_size / 1024))


if __name__ == "__main__":
    main()
