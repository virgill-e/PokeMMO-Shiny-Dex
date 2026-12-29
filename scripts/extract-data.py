#!/usr/bin/env python3
"""
Extracts encounter data from the PokeMMO-Tools/pokemmo-hub repository into
JSON files consumed by the Nuxt app: horde encounters and single ("unique")
encounters (kept separate since they're two different farming styles), plus
a standalone English->French Pokemon name map used wherever a Pokemon name
comes from a source outside this data (e.g. the Altering Cave rotation
sheet), and the breeding dataset (species, families, egg moves).

Source: https://github.com/PokeMMO-Tools/pokemmo-hub
  - src/data/pokemmo/monster.json (per-pokemon encounter locations, incl. season + horde flags)
  - src/locales/fr-FR/monster.json (French pokemon names)
  - src/locales/fr-FR/locations.json (French location names)
  - src/data/pokemmo/egg-move-chain.json (who can pass each egg move, and how they get it)
French move names come from PokeAPI (pokemmo-hub has none).

Output goes to public/data/ (not app/data/) and is fetched at runtime rather
than bundled: the singles dataset alone is ~30MB uncompressed, way too big
to inline into the JS bundle.

Re-run this script whenever pokemmo-hub updates its data:
  python3 scripts/extract-data.py
Only the breeding dataset:
  python3 scripts/extract-data.py --breeding
"""
import csv
import io
import json
import re
import sys
import urllib.request
from pathlib import Path

BASE_URL = "https://raw.githubusercontent.com/PokeMMO-Tools/pokemmo-hub/main"
MONSTER_JSON_URL = f"{BASE_URL}/src/data/pokemmo/monster.json"
FR_MONSTER_URL = f"{BASE_URL}/src/locales/fr-FR/monster.json"
FR_LOCATIONS_URL = f"{BASE_URL}/src/locales/fr-FR/locations.json"
EGG_CHAIN_URL = f"{BASE_URL}/src/data/pokemmo/egg-move-chain.json"
MOVES_URL = f"{BASE_URL}/src/data/pokemmo/moves.json"
MOVE_NAMES_URL = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/move_names.csv"

OUTPUT_DIR = Path(__file__).parent.parent / "public" / "data"
HORDES_OUTPUT_PATH = OUTPUT_DIR / "hordes.json"
SINGLES_OUTPUT_PATH = OUTPUT_DIR / "singles.json"
POKEMON_NAMES_FR_OUTPUT_PATH = OUTPUT_DIR / "pokemon-names-fr.json"
BREEDING_OUTPUT_PATH = OUTPUT_DIR / "breeding.json"

# Above this id, monster.json lists alternate forms and event bosses.
LAST_SPECIES_ID = 649
FRENCH_LANGUAGE_ID = "5"

# Location suffixes (the "(...)" part of e.g. "Dragonspiral Tower (Outside)") aren't
# covered by pokemmo-hub's French locations file, which only translates the base name.
# Translated by hand from the full list of distinct suffixes found in monster.json.
SUFFIX_TRANSLATIONS_FR = {
    "1F": "1F", "2F": "2F", "3F": "3F", "4F": "4F", "5F": "5F", "6F": "6F",
    "7F": "7F", "8F": "8F", "9F": "9F", "10F": "10F",
    "B1F": "B1F", "B2F": "B2F", "B3F": "B3F", "B4F": "B4F", "B5F": "B5F", "B6F": "B6F",
    "1F East": "1F Est", "1F North": "1F Nord", "1F West": "1F Ouest",
    "4F North": "4F Nord", "4F South": "4F Sud",
    "B1F East": "B1F Est", "B1F West": "B1F Ouest",
    "B2F East": "B2F Est", "B2F West": "B2F Ouest",
    "B3F West": "B3F Ouest",
    "Tower 1F": "Tour 1F", "Tower 2F": "Tour 2F", "Tower 3F": "Tour 3F",
    "Tower 4F": "Tour 4F", "Tower 5F": "Tour 5F",
    "Area 1": "Zone 1", "Area 2": "Zone 2", "Area 3": "Zone 3",
    "Area 4": "Zone 4", "Area 5": "Zone 5", "Area 6": "Zone 6",
    "North Area": "Zone Nord", "South Area": "Zone Sud",
    "East Area": "Zone Est", "West Area": "Zone Ouest",
    "Northeast Area": "Zone Nord-Est", "Northwest Area": "Zone Nord-Ouest",
    "Southeast Area": "Zone Sud-Est", "Southwest Area": "Zone Sud-Ouest",
    "Center Area": "Zone Centrale",
    "North": "Nord", "South": "Sud", "East": "Est", "West": "Ouest",
    "Back Room": "Salle Arrière", "Cold Room": "Salle Froide",
    "Dining Room": "Salle à Manger", "Hidden Room": "Salle Cachée",
    "Northern Room": "Salle Nord", "Southern Room": "Salle Sud",
    "Northwest Room": "Salle Nord-Ouest",
    "Inner": "Intérieur", "Outer": "Extérieur",
    "Interior": "Intérieur", "Upper Interior": "Intérieur Supérieur", "Lower Interior": "Intérieur Inférieur",
    "Outside": "Extérieur", "Entrance": "Entrée", "Entryway": "Entrée",
    "Forest": "Forêt", "Gate": "Porte", "Center": "Centre", "Depths": "Profondeurs",
    "Mountainside": "Flanc de Montagne", "North Mountainside": "Flanc Nord",
    "South Mountainside": "Flanc Sud", "Upper Mountainside": "Flanc Supérieur",
    "Lower Mountainside": "Flanc Inférieur",
    "Rooftop": "Toit", "Summit": "Sommet", "Tunnel": "Tunnel", "Cave": "Grotte",
    "???": "???",
    "Route 124": "Route 124", "Route 126": "Route 126",
}

LOCATION_SUFFIX_RE = re.compile(r"^(.*?)\s*\((.+)\)\s*$")


def fetch_json(url):
    with urllib.request.urlopen(url) as resp:
        return json.load(resp)


def mojibake_variant(s):
    """pokemmo-hub's fr-FR json has some UTF-8-as-Latin-1 mangled keys
    (e.g. 'pokémon tower' -> 'pokã©mon tower'); try that form as a fallback."""
    try:
        return s.encode("utf-8").decode("latin1")
    except UnicodeError:
        return None


def translate(name, table):
    key = name.lower()
    if key in table:
        return table[key]
    mojibake = mojibake_variant(key)
    if mojibake and mojibake.lower() in table:
        return table[mojibake.lower()]
    return name


def translate_location(full_name, table):
    match = LOCATION_SUFFIX_RE.match(full_name)
    if not match:
        return translate(full_name, table)
    base, suffix = match.group(1), match.group(2)
    base_fr = translate(base, table)
    suffix_fr = SUFFIX_TRANSLATIONS_FR.get(suffix, suffix)
    return f"{base_fr} ({suffix_fr})"


def extract_records(monsters, fr_monster, fr_locations):
    """Returns (hordes, singles): every location entry, split by whether it's
    a horde encounter (is_horde_3x/5x) or a regular ("unique") one."""
    hordes = []
    singles = []
    for mon in monsters:
        types = list(dict.fromkeys(mon.get("types", [])))  # dedupe, keep order
        name_fr = translate(mon["name"], fr_monster)

        # abilities is always [ability1, ability2, hiddenAbility]; ability2
        # duplicates ability1 when the species only has one regular ability,
        # and a "--" placeholder means no hidden ability is defined.
        raw_abilities = mon.get("abilities", [])
        regular = [a["name"] for a in raw_abilities[:2] if a and a.get("name") and a["name"] != "--"]
        abilities = list(dict.fromkeys(regular))
        hidden = raw_abilities[2]["name"] if len(raw_abilities) > 2 and raw_abilities[2] and raw_abilities[2].get("name") not in (None, "--") else None

        # Effort Value yield: the stat(s) (and amount) a defeated wild
        # Pokemon awards, e.g. Venusaur gives 2 Sp. Atk + 1 Sp. Def. Most
        # species yield a single stat, but some award up to 3.
        yields = mon.get("yields") or {}
        EV_STAT_FIELDS = [
            ("hp", "ev_hp"), ("attack", "ev_attack"), ("defense", "ev_defense"),
            ("speed", "ev_speed"), ("spAttack", "ev_sp_attack"), ("spDefense", "ev_sp_defense"),
        ]
        ev_yields = [
            {"stat": stat, "amount": yields[field]}
            for stat, field in EV_STAT_FIELDS
            if yields.get(field)
        ]
        # Base experience yield, the species constant used by the EXP formula.
        base_exp = yields.get("exp") or 0
        # Lowercase PokeMMO names ("water a", "chaos", "cannot breed", ...).
        egg_groups = mon.get("egg_groups") or []

        for loc in mon.get("locations", []):
            location_en = loc.get("location_name_full") or loc.get("location_name")
            horde_size = 5 if loc.get("is_horde_5x") else 3 if loc.get("is_horde_3x") else None

            record = {
                "pokemonId": mon["id"],
                "pokemonName": mon["name"],
                "pokemonNameFr": name_fr,
                "types": types,
                "abilities": abilities,
                "hiddenAbility": hidden,
                "evYields": ev_yields,
                "baseExp": base_exp,
                "eggGroups": egg_groups,
                "region": loc.get("region_name"),
                "location": location_en,
                "locationFr": translate_location(location_en, fr_locations),
                "season": loc.get("season") or "Any",
                "encounterType": loc.get("type"),
                "minLevel": loc.get("min_level"),
                "maxLevel": loc.get("max_level"),
                "rarity": {
                    "morning": loc.get("rarity_morning"),
                    "day": loc.get("rarity_day"),
                    "night": loc.get("rarity_night"),
                },
            }

            if horde_size is None:
                singles.append(record)
            else:
                hordes.append({**record, "hordeSize": horde_size})

    return hordes, singles


# egg-move-chain.json encodes how a Pokemon gets a move in its "level" field:
# a real level up to 100, or one of these codes (checked against the learnsets
# in monster.json). 108 means "as an egg move": the chain goes on.
CHAIN_METHODS = {101: "special", 105: "item", 106: "evolve", 107: "prevo"}


def fetch_french_move_names():
    with urllib.request.urlopen(MOVE_NAMES_URL) as resp:
        rows = csv.DictReader(io.StringIO(resp.read().decode("utf-8")))
        return {int(r["move_id"]): r["name"] for r in rows if r["local_language_id"] == FRENCH_LANGUAGE_ID}


def extract_breeding(monsters, fr_monster, chains, moves, fr_moves):
    """Everything the breeding planner needs: species grouped in evolution
    families (`base` is the first stage, what an egg hatches into), and for
    each family its egg moves with the Pokemon able to pass them."""
    species = {m["id"]: m for m in monsters if m["id"] <= LAST_SPECIES_ID}
    parent = {e["id"]: m["id"] for m in species.values() for e in m.get("evolutions", [])}

    def base_of(mon_id):
        while mon_id in parent:
            mon_id = parent[mon_id]
        return mon_id

    def wild(mon):
        """Encounter modes of the app listing this Pokemon, for "where to find it" links."""
        hordes = {bool(loc.get("is_horde_3x") or loc.get("is_horde_5x")) for loc in mon.get("locations", [])}
        return [mode for mode, is_horde in (("hordes", True), ("singles", False)) if is_horde in hordes]

    out_species = [
        {
            "id": m["id"],
            "name": m["name"],
            "nameFr": translate(m["name"], fr_monster),
            "base": base_of(m["id"]),
            "gender": m["gender_ratio"],
            "eggGroups": m["egg_groups"],
            "types": list(dict.fromkeys(m["types"])),
            "evolvesTo": [e["id"] for e in m.get("evolutions", [])],
            "obtainable": m["obtainable"],
            "wild": wild(m),
        }
        for m in sorted(species.values(), key=lambda m: m["id"])
    ]

    # (family, move) -> direct giver -> shortest way for that giver to know it
    givers = {}
    for chain in chains:
        if any(step["monster_id"] not in species for step in chain):
            continue
        target, giver, last = chain[0], chain[1], chain[-1]
        if last["level"] == 108:
            continue
        via = [step["monster_id"] for step in chain[2:]]
        entry = {"id": giver["monster_id"]}
        if via:
            entry["via"] = via
        if last["level"] in CHAIN_METHODS:
            entry["how"] = CHAIN_METHODS[last["level"]]
        else:
            entry["level"] = last["level"]
        key = (base_of(target["monster_id"]), target["move_id"])
        known = givers.setdefault(key, {}).get(entry["id"])
        if known is None or len(via) < len(known.get("via", [])):
            givers[key][entry["id"]] = entry

    egg_moves = {}
    for m in species.values():
        for move in m["moves"]:
            if not move["type"].startswith("EGG"):
                continue
            family = egg_moves.setdefault(base_of(m["id"]), {})
            found = list(givers.get((base_of(m["id"]), move["id"]), {}).values())
            # Longer chains are only worth showing when nobody learns it directly.
            direct = [g for g in found if "via" not in g]
            shortest = min((len(g.get("via", [])) for g in found), default=0)
            family[move["id"]] = direct or [g for g in found if len(g["via"]) == shortest]

    used = {move_id for family in egg_moves.values() for move_id in family}
    return {
        "species": out_species,
        "moves": {
            m["id"]: {"name": m["name"], "nameFr": fr_moves.get(m["id"], m["name"]), "type": m["type"]}
            for m in moves if m["id"] in used
        },
        "eggMoves": {
            base: [{"move": move_id, "givers": g} for move_id, g in sorted(family.items())]
            for base, family in sorted(egg_moves.items())
        },
    }


def write_breeding(monsters, fr_monster):
    data = extract_breeding(
        monsters, fr_monster, fetch_json(EGG_CHAIN_URL), fetch_json(MOVES_URL), fetch_french_move_names(),
    )
    BREEDING_OUTPUT_PATH.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Wrote {len(data['species'])} species and {len(data['moves'])} egg moves to {BREEDING_OUTPUT_PATH}")


def write_json(records, path):
    records.sort(key=lambda r: (r["region"], r["location"], r["pokemonName"]))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(records, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )


def main():
    monsters = fetch_json(MONSTER_JSON_URL)
    fr_monster = fetch_json(FR_MONSTER_URL)
    write_breeding(monsters, fr_monster)
    if "--breeding" in sys.argv:
        return
    fr_locations = fetch_json(FR_LOCATIONS_URL)

    hordes, singles = extract_records(monsters, fr_monster, fr_locations)

    write_json(hordes, HORDES_OUTPUT_PATH)
    write_json(singles, SINGLES_OUTPUT_PATH)
    POKEMON_NAMES_FR_OUTPUT_PATH.write_text(
        json.dumps(fr_monster, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    print(f"Wrote {len(hordes)} horde encounter records to {HORDES_OUTPUT_PATH}")
    print(f"Wrote {len(singles)} single encounter records to {SINGLES_OUTPUT_PATH}")
    print(f"Wrote {len(fr_monster)} pokemon name translations to {POKEMON_NAMES_FR_OUTPUT_PATH}")


if __name__ == "__main__":
    main()
