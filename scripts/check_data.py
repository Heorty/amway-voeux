"""Vérifie data/voeux.json : JSON valide, ids uniques, clés attendues."""
import json, sys, pathlib

path = pathlib.Path(__file__).resolve().parent.parent / "data" / "voeux.json"
data = json.loads(path.read_text(encoding="utf-8"))
REQUIRED = ["id", "t", "y", "p", "e", "aff"]

errors = []
ids = set()
for i, v in enumerate(data):
    if v.get("id") in ids:
        errors.append(f"id en double : {v.get('id')}")
    ids.add(v.get("id"))
    for k in REQUIRED:
        if k not in v:
            errors.append(f"vœu #{i} (id {v.get('id')}) : clé manquante « {k} »")

print(f"{len(data)} vœux, {len({v.get('p') for v in data})} pays")
if errors:
    print("\n".join(errors))
    sys.exit(1)
print("OK")
