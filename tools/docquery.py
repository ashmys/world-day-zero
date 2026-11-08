import os
import re
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "godot_docs_xml")


def class_files():
    for base, _dirs, files in os.walk(DOCS):
        for f in files:
            if f.endswith(".xml"):
                yield os.path.join(base, f)


def load(name):
    path = os.path.join(DOCS, "doc", "classes", name + ".xml")
    if not os.path.isfile(path):
        for p in class_files():
            if os.path.basename(p) == name + ".xml":
                path = p
                break
    if not os.path.isfile(path):
        sys.exit("class not found: " + name)
    return ET.parse(path).getroot()


def clean(text):
    return re.sub(r"\s+", " ", text or "").strip()


def cmd_brief(name):
    print(clean(load(name).findtext("brief_description")))


def cmd_inherits(name):
    print(load(name).get("inherits", ""))


def cmd_methods(name):
    for m in load(name).iter("method"):
        print(m.get("name"))


def cmd_method(cls, meth):
    for m in load(cls).iter("method"):
        if m.get("name") == meth:
            print(clean(m.findtext("description")))
            return
    sys.exit("method not found: " + meth)


def cmd_signals(name):
    for s in load(name).iter("signal"):
        print(s.get("name"))


def cmd_members(name):
    for m in load(name).iter("member"):
        print(m.get("name") + " (" + m.get("type") + ")")


def cmd_constants(name):
    for c in load(name).iter("constant"):
        print(c.get("name") + ": " + (c.get("value") or ""))


def cmd_enum(prefix):
    seen = set()
    for p in class_files():
        try:
            root = ET.parse(p).getroot()
        except ET.ParseError:
            continue
        cls = root.get("name", "?")
        for c in root.iter("constant"):
            name = c.get("name", "")
            if name.startswith(prefix) and name not in seen:
                seen.add(name)
                print(cls + "." + name + " = " + (c.get("value") or ""))


def cmd_find(term):
    for p in class_files():
        if term.lower() in os.path.basename(p).lower():
            print(p)


def cmd_subclasses(name):
    for p in class_files():
        try:
            root = ET.parse(p).getroot()
        except ET.ParseError:
            continue
        if root.get("inherits") == name:
            print(root.get("name"))


def cmd_search(term):
    pat = re.compile(re.escape(term), re.IGNORECASE)
    for p in class_files():
        try:
            with open(p, encoding="utf-8") as fh:
                text = fh.read()
        except OSError:
            continue
        for line_no, line in enumerate(text.splitlines(), 1):
            if pat.search(line):
                print(p + ":" + str(line_no) + ": " + clean(line)[:160])


COMMANDS = {
    "brief": (1, cmd_brief),
    "inherits": (1, cmd_inherits),
    "methods": (1, cmd_methods),
    "method": (2, cmd_method),
    "signals": (1, cmd_signals),
    "members": (1, cmd_members),
    "constants": (1, cmd_constants),
    "enum": (1, cmd_enum),
    "find": (1, cmd_find),
    "subclasses": (1, cmd_subclasses),
    "search": (1, cmd_search),
}


def main():
    if len(sys.argv) < 2 or sys.argv[1] not in COMMANDS:
        sys.exit("usage: docquery.py <" + "|".join(COMMANDS) + "> ...")
    arity, fn = COMMANDS[sys.argv[1]]
    args = sys.argv[2:]
    if len(args) != arity:
        sys.exit("expected " + str(arity) + " argument(s)")
    fn(*args)


if __name__ == "__main__":
    main()
