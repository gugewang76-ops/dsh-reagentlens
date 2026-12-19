"""Build the offline human symbol index from an HGNC complete-set TSV.

Only the approved symbols of protein-coding genes are exposed. All approved
records count when excluding ambiguous symbols or cross-references.
No network requests and no product data.
"""
import argparse
import csv
import hashlib
import json
import re
from collections import defaultdict
from datetime import date
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("source", type=Path)
parser.add_argument("--date", type=date.fromisoformat, required=True)
parser.add_argument("--output", type=Path, default=Path("src/ab-genes.json"))
args = parser.parse_args()
with args.source.open(encoding="utf-8-sig", newline="") as stream:
    records = [d for d in csv.DictReader(stream, delimiter="\t") if d["status"] == "Approved"]
coding = [d for d in records if d["locus_group"] == "protein-coding gene"]
if not 18000 <= len(coding) <= 26000:
    raise ValueError("unexpected HGNC export")

def key(s):
    return re.sub(r"[- _]", "", s).upper()

def aliases(d):
    return [a.strip() for col in ("alias_symbol", "prev_symbol") for a in d[col].split("|")
            if re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 _-]{2,24}", a.strip()) and
            re.search("[A-Za-z]", a) and len(key(a)) >= 3]

def refs(d):
    return [u for col in ("uniprot_ids", "ensembl_gene_id") for u in d[col].split("|") if u]

symbols = defaultdict(set)
owners = defaultdict(set)
identifiers = defaultdict(set)
for d in records:
    g = d["symbol"]
    symbols[key(g)].add(g)
    for term in aliases(d):
        owners[key(term)].add(g)
    for code in refs(d):
        identifiers[code].add(g)

out = []
used = set()
for d in sorted(coding, key=lambda v: v["symbol"]):
    g = d["symbol"]
    # A trailing @ identifies a gene cluster, not one product identity.
    if g.endswith("@"):
        continue
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,36}", g):
        raise ValueError("unexpected HGNC symbol " + g)
    hgnc = int(d["hgnc_id"].split(":")[1])
    acc, ens = d["uniprot_ids"], d["ensembl_gene_id"]
    if not re.fullmatch(r"[A-Z0-9]{6}(?:[A-Z0-9]{4})?", acc) or identifiers[acc] != {g}:
        acc = ""
    if not re.fullmatch(r"ENSG[0-9]{11}", ens) or identifiers[ens] != {g}:
        ens = ""
    chosen = {}
    for a in aliases(d):
        k = key(a)
        if k not in symbols and owners[k] == {g} and k not in identifiers:
            chosen.setdefault(k, a)
    out.append([g, hgnc, acc, ens, *chosen.values()])
    used.add(g)
if len(used) != len(out):
    raise ValueError("duplicate HGNC gene")
ambiguous = [[k, *sorted(group & used)] for k, group in sorted(owners.items())
             if k not in symbols and k not in identifiers and len(group & used) >= 2]
data = dict(source="HGNC complete set", url="https://www.genenames.org/download/",
            license="CC0", date=args.date.isoformat(),
            sha256=hashlib.sha256(args.source.read_bytes()).hexdigest(),
            columns=["symbol", "hgnc_id", "uniprot", "ensembl", "...aliases"],
            genes=out, ambiguous=ambiguous)
raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8") + b"\n"
if len(raw) > 3500000:
    raise ValueError("unexpected index size")
args.output.write_bytes(raw)
print(len(out), "genes", sum(len(r)-4 for r in out), "unique aliases",
      len(ambiguous), "multi-gene names", len(raw), "bytes", hashlib.sha256(raw).hexdigest())
