"""Writes data/startups.json in its hand-readable layout: one startup per block, one founder per line.
Usage: python3 scripts/format-startups.py [in.json] [out.json]  (defaults: data/startups.json in place)"""
import json, sys
j = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
HEAD = ["id", "name", "domain", "city", "sectors", "stage", "founded"]
def fmt(d):
    out = []
    for s in d:
        head = ",".join(f'{j(k)}:{j(s[k])}' for k in HEAD)
        lines = ["  {" + head + ","]
        lines.append(f'   "about":{j(s["about"])},')
        lines.append(f'   "why":{j(s["why"])},')
        fs = s["founders"]
        if len(fs) == 1: lines.append(f'   "founders":[{j(fs[0])}],')
        else:
            lines.append('   "founders":[')
            lines += [f"     {j(f)}" + ("]," if i == len(fs) - 1 else ",") for i, f in enumerate(fs)]
        rest = [k for k in s if k not in HEAD + ["about", "why", "founders", "sources"]]
        for k in rest: lines.append(f'   {j(k)}:{j(s[k])},')
        lines.append(f'   "sources":{j(s["sources"])}' + "}")
        out.append("\n".join(lines))
    return "[\n" + ",\n".join(out) + "\n]\n"
if __name__ == "__main__":
    src = sys.argv[1] if len(sys.argv) > 1 else "data/startups.json"
    dst = sys.argv[2] if len(sys.argv) > 2 else src
    text = fmt(json.load(open(src)))
    open(dst, "w").write(text)
