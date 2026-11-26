#!/usr/bin/env python3
"""
organize_js.py — recursively tidy JavaScript files.

For every *.js file under PATH (default: the current directory):

  1. The file is split into top-level statements by a small JS-aware
     scanner (strings, template literals incl. ${...}, comments and regex
     literals are understood, so their contents are never modified).
  2. Statements are re-grouped, preserving relative order within groups:

         "use strict" directives
         import statements
         global variables   (var / let / const, incl. `export ...`)
         functions/classes  (function, class, incl. `export`, `async`)
         everything else    (calls, if-blocks, module.exports = ..., ...)

  3. The file is rewritten with exactly one blank line between top-level
     functions (and between groups), trailing whitespace stripped, and
     runs of blank lines collapsed to one (--no-squeeze to disable).

Statement text is moved verbatim; only surrounding whitespace changes.
Files that fail a parse round-trip check are left untouched and reported.

!! Reordering changes *when* top-level code runs. Use --dry-run first and
   review with `git diff`. Caveats:
     * classes are TDZ bindings: `const a = new Animal()` placed above a
       later `class Animal {}` would throw;
     * a global initialiser with side effects now runs earlier.
   Use --no-reorder to only fix spacing without moving statements.

Usage:
    python organize_js.py                     # ./ recursively
    python organize_js.py src --dry-run
    python organize_js.py app.js --ext .js,.mjs
"""

import argparse
import os
import re
import shutil
import sys

WORD_CHARS = set(
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_$"
)

# keywords after which a `/` starts a regex literal instead of division
REGEX_KEYWORDS = {
    "return", "typeof", "instanceof", "in", "of", "new", "delete", "void",
    "throw", "case", "do", "else", "yield", "await",
}

# a top-level `}` only ends a statement when the statement starts with one
# of these words (otherwise we glue on to the next `;` — safer)
DECL_HEADS = {
    "function", "class", "if", "for", "while", "switch", "try", "do",
    "else", "const", "let", "var", "export", "with", "async",
}

# words just before a top-level `{` that make it a statement block
# (anything else, e.g. after `=`, is an object literal -> glue until `;`)
BLOCK_HEAD_WORDS = {"else", "do", "try", "finally", "class"}

EXCLUDED_DIRS = {
    "node_modules", "bower_components", "vendor",
    "dist", "build", "out", "coverage",
}

GROUP_ORDER = {"directive": 0, "import": 1, "var": 2, "func": 3, "other": 4}
KIND_LABEL = {
    "directive": "directives", "import": "imports", "var": "vars",
    "func": "functions", "other": "other",
}

DIRECTIVE_RE = re.compile(r"^(['\"])use strict\1\s*;")
IMPORT_RE = re.compile(r"^import(?=[\s{*'\"])")
EXPORT_FUNC_RE = re.compile(r"^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\b")
CLASS_RE = re.compile(r"^(?:export\s+)?(?:default\s+)?class\b")
EXPORT_VAR_RE = re.compile(r"^(?:export\s+)?(?:const|let|var)\b")
FUNC_VALUED_RE = re.compile(
    r"^(?:export\s+)?(?:const|let|var)\s+[\w$]+\s*=\s*"
    r"(?:async\s+)?(?:function\b|\w+\s*=>|\([^)]*\)\s*=>|class\b)"
)
CLASS_DECL_RE = re.compile(r"^\s*(?:export\s+)?(?:default\s+)?class\b", re.M)


# ---------------------------------------------------------------------------

def skip_string(src, pos):
    """src[pos] is a quote; return index just past the closing quote."""
    quote = src[pos]
    n = len(src)
    pos += 1
    while pos < n:
        c = src[pos]
        if c == "\\":
            pos += 2
            continue
        if c == quote:
            return pos + 1
        if c == "\n":
            raise JSSyntaxError("unterminated string literal")
        pos += 1
    raise JSSyntaxError("unterminated string literal")


def skip_template(src, pos):
    """src[pos] is a backtick; return index just past the closing backtick."""
    n = len(src)
    pos += 1
    while pos < n:
        c = src[pos]
        if c == "\\":
            pos += 2
            continue
        if c == "`":
            return pos + 1
        if c == "$" and pos + 1 < n and src[pos + 1] == "{":
            pos = skip_interpolation(src, pos + 2)
            continue
        pos += 1
    raise JSSyntaxError("unterminated template literal")


def skip_interpolation(src, pos):
    """pos points just after `${`; return index just past the matching `}`."""
    n = len(src)
    depth = 1
    while pos < n:
        c = src[pos]
        if c == "/" and pos + 1 < n and src[pos + 1] == "/":
            j = src.find("\n", pos + 2)
            if j == -1:
                raise JSSyntaxError("unterminated comment in template")
            pos = j
            continue
        if c == "/" and pos + 1 < n and src[pos + 1] == "*":
            j = src.find("*/", pos + 2)
            if j == -1:
                raise JSSyntaxError("unterminated comment in template")
            pos = j + 2
            continue
        if c in "'\"":
            pos = skip_string(src, pos)
            continue
        if c == "`":
            pos = skip_template(src, pos)
            continue
        if c in "([{":
            depth += 1
            pos += 1
            continue
        if c == "}":
            if depth == 1:
                return pos + 1
            depth -= 1
            pos += 1
            continue
        if c in ")]":
            depth -= 1
            pos += 1
            continue
        pos += 1
    raise JSSyntaxError("unterminated template interpolation")


def skip_regex(src, pos):
    """src[pos] is a `/` that starts a regex; return index past the regex."""
    n = len(src)
    pos += 1
    in_class = False
    while pos < n:
        c = src[pos]
        if c == "\\":
            pos += 2
            continue
        if c == "\n":
            raise JSSyntaxError("newline inside regex literal")
        if c == "[":
            in_class = True
        elif c == "]":
            in_class = False
        elif c == "/" and not in_class:
            pos += 1
            while pos < n and (src[pos].isalnum() or src[pos] in "_$"):
                pos += 1          # flags: g, pos, m, s, u, y ...
            return pos
        pos += 1
    raise JSSyntaxError("unterminated regex literal")


def regex_allowed(word, last_sig):
    """Heuristic: is a `/` at this point a regex start rather than division?"""
    if word in REGEX_KEYWORDS:
        return True
    if word:                       # ends with an identifier or number
        return False
    if last_sig is None:
        return True
    if last_sig in ")]'\"`":
        return False
    if last_sig == "}":
        return False
    return True


def peek_word(src, start):
    """Skip whitespace/comments from start; return (word, index_after_word)."""
    n = len(src)
    while start < n:
        c = src[start]
        if c in " \t\r\n":
            start += 1
        elif c == "/" and start + 1 < n and src[start + 1] == "/":
            j = src.find("\n", start + 2)
            start = n if j == -1 else j
        elif c == "/" and start + 1 < n and src[start + 1] == "*":
            j = src.find("*/", start + 2)
            if j == -1:
                return "", start
            start = j + 2
        elif c in WORD_CHARS:
            j = start
            while j < n and src[j] in WORD_CHARS:
                j += 1
            return src[start:j], j
        else:
            return "", start
    return "", start


def strip_leading_ws_comments(text, start=0):
    """Index of the first char of `text` that is neither whitespace nor a
    comment (scanning forward from `start`)."""
    i, n = start, len(text)
    while i < n:
        c = text[i]
        if c in " \t\r\n":
            i += 1
        elif c == "/" and i + 1 < n and text[i + 1] == "/":
            j = text.find("\n", i + 2)
            i = n if j == -1 else j
        elif c == "/" and i + 1 < n and text[i + 1] == "*":
            j = text.find("*/", i + 2)
            if j == -1:
                return i
            i = j + 2
        else:
            break
    return i


# ---------------------------------------------------------------------------
# statement classification
# ---------------------------------------------------------------------------



class JSSyntaxError(Exception):
    """The scanner could not make sense of a file."""


# ---------------------------------------------------------------------------
# low-level scanning helpers

def classify(text):
    """Return (group, function_like) for one top-level statement chunk."""
    code = text[strip_leading_ws_comments(text):]
    if not code.strip():
        return "other", False
    if DIRECTIVE_RE.match(code):
        return "directive", False
    if IMPORT_RE.match(code):
        return "import", False
    if EXPORT_FUNC_RE.match(code) or CLASS_RE.match(code):
        return "func", True
    if EXPORT_VAR_RE.match(code):
        # `const f = () => {...}` is spaced like a function
        return "var", bool(FUNC_VALUED_RE.match(code))
    return "other", False


# ---------------------------------------------------------------------------
# splitting a file into top-level statements
# ---------------------------------------------------------------------------

def split_top_level(src):
    """Split `src` into top-level statement chunks.

    Returns a list of (group, function_like, text). Raises JSSyntaxError
    when the file cannot be scanned reliably (e.g. unbalanced brackets).
    """
    n = len(src)
    i = 0
    stmt_start = 0
    stack = []            # (open_char, opens_a_statement_block)
    word = ""             # identifier/number currently being accumulated
    w1 = w2 = w3 = ""     # last three completed words
    last_sig = None       # last significant code character seen
    chunks = []

    def finalize(end):
        nonlocal stmt_start
        text = src[stmt_start:end]
        stmt_start = end
        if text.strip():
            group, func_like = classify(text)
            chunks.append((group, func_like, text))

    while i < n:
        c = src[i]

        if c in " \t\r\n":
            i += 1
            continue

        if c == "/" and i + 1 < n and src[i + 1] == "/":       # line comment
            j = src.find("\n", i + 2)
            i = n if j == -1 else j
            continue

        if c == "/" and i + 1 < n and src[i + 1] == "*":       # block comment
            j = src.find("*/", i + 2)
            if j == -1:
                raise JSSyntaxError("unterminated block comment")
            i = j + 2
            continue

        if c in "'\"":
            i = skip_string(src, i)
            last_sig, word = c, ""
            continue

        if c == "`":
            i = skip_template(src, i)
            last_sig, word = "`", ""
            continue

        if c == "/" and regex_allowed(word, last_sig):
            i = skip_regex(src, i)
            last_sig, word = "/", ""
            continue

        # ------------------- plain code character -------------------
        prev_sig, prev_w1, prev_w2, prev_w3 = last_sig, w1, w2, w3
        if c in WORD_CHARS:
            word += c
        else:
            if word:
                w3, w2, w1 = w2, w1, word
            word = ""
        last_sig = c

        if c in "([{":
            stmt_block = False
            if c == "{" and not stack:
                stmt_block = (
                    prev_sig in (")", ">")               # ) {  or  => {
                    or prev_w1 in BLOCK_HEAD_WORDS
                    or prev_w2 in BLOCK_HEAD_WORDS
                    or prev_w3 in BLOCK_HEAD_WORDS       # else/do/try/finally/class
                )
            stack.append((c, stmt_block))
            i += 1
            continue

        if c in ")]}":
            if not stack:
                raise JSSyntaxError("unbalanced '%s'" % c)
            opened, stmt_block = stack.pop()
            if (c == ")" and opened != "(") or \
               (c == "]" and opened != "[") or \
               (c == "}" and opened != "{"):
                raise JSSyntaxError("'%s' closed by '%s'" % (opened, c))
            if c == "}" and not stack and stmt_block:
                head = peek_word(src, stmt_start)[0]
                if head in DECL_HEADS:
                    nxt = peek_word(src, i + 1)[0]
                    cont = (nxt in ("else", "catch", "finally")
                            or (nxt == "while" and head == "do"))
                    if not cont:
                        end = i + 1
                        j = strip_leading_ws_comments(src, end)
                        if j < n and src[j] == ";":    # keep `};` together
                            end = j + 1
                        finalize(end)
                        i = end
                        continue
            i += 1
            continue

        if c == ";" and not stack:
            finalize(i + 1)
            i += 1
            continue

        i += 1

    if stack:
        raise JSSyntaxError("unclosed '%s'" % stack[-1][0])
    if stmt_start < n:
        finalize(n)
    return chunks


# ---------------------------------------------------------------------------
# cleaning + regrouping
# ---------------------------------------------------------------------------

def clean(text, squeeze=True):
    """Strip surrounding blank lines and per-line trailing whitespace;
    optionally collapse runs of 2+ blank lines to one."""
    lines = [ln.rstrip() for ln in text.split("\n")]
    while lines and not lines[0]:
        lines.pop(0)
    while lines and not lines[-1]:
        lines.pop()
    out = "\n".join(lines)
    if squeeze:
        out = re.sub(r"\n{3,}", "\n\n", out)
    return out


def reorganize(chunks, squeeze=True, reorder=True):
    """Stable-sort chunks into group order and join them.

    Returns (body, counts, reordered).
    """
    ordered = chunks
    if reorder:
        ordered = sorted(chunks, key=lambda ck: GROUP_ORDER[ck[0]])  # stable

    parts, kept = [], []
    prev_kind = prev_fl = None
    for kind, func_like, text in ordered:
        t = clean(text, squeeze)
        if not t:
            continue
        if parts:
            blank = prev_kind != kind or func_like or prev_fl
            parts.append("\n\n" if blank else "\n")
        parts.append(t)
        kept.append(kind)
        prev_kind, prev_fl = kind, func_like

    body = "".join(parts)
    if body:
        body += "\n"

    orig_kinds = [k for k, _fl, t in chunks if clean(t, squeeze)]
    reordered = kept != orig_kinds
    counts = {}
    for k in kept:
        counts[k] = counts.get(k, 0) + 1
    return body, counts, reordered


def format_js(src, squeeze=True, reorder=True):
    """Return (new_text, counts, reordered) for one file's source."""
    prefix = ""
    if src.startswith("\ufeff"):                  # keep BOM first
        prefix, src = "\ufeff", src[1:]
    if src.startswith("#!"):                      # keep shebang first
        nl = src.find("\n")
        if nl == -1:
            return prefix + src, {}, False
        prefix += src[: nl + 1]
        src = src[nl + 1:]

    chunks = split_top_level(src)
    if not chunks:
        return prefix + src, {}, False

    body, counts, reordered = reorganize(chunks, squeeze, reorder)
    split_top_level(body)                         # round-trip sanity check

    if "\r\n" in src:
        body = body.replace("\n", "\r\n")
    return prefix + body, counts, reordered


# ---------------------------------------------------------------------------
# driver
# ---------------------------------------------------------------------------

def iter_js_files(root, exts, skip_dirs):
    if os.path.isfile(root):
        yield root
        return
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = sorted(
            d for d in dirnames
            if d not in skip_dirs and not d.startswith(".")
        )
        for name in sorted(filenames):
            if os.path.splitext(name)[1].lower() in exts:
                yield os.path.join(dirpath, name)


def main(argv=None):
    parser = argparse.ArgumentParser(
        prog="organize_js.py",
        description=(
            "Recursively tidy .js files: move top-level global variable "
            "declarations above function declarations and enforce exactly "
            "one blank line between functions."
        ),
    )
    parser.add_argument("path", nargs="?", default=".",
                        help="file or directory (default: current directory)")
    parser.add_argument("--ext", default=".js", metavar="LIST",
                        help="comma-separated extensions (default: .js)")
    parser.add_argument("--exclude", nargs="*", default=[], metavar="DIR",
                        help="extra directory names to skip")
    parser.add_argument("--dry-run", action="store_true",
                        help="report what would change; write nothing")
    parser.add_argument("--no-reorder", action="store_true",
                        help="only fix spacing; never move statements")
    parser.add_argument("--no-squeeze", action="store_true",
                        help="keep runs of blank lines inside statements")
    parser.add_argument("--backup", action="store_true",
                        help="write a .bak copy next to each modified file")
    parser.add_argument("-q", "--quiet", action="store_true",
                        help="only print problems and the summary")
    args = parser.parse_args(argv)

    root = args.path
    if not os.path.exists(root):
        parser.error("path not found: %s" % root)

    exts = {"." + e.lower().strip().lstrip(".")
            for e in args.ext.split(",") if e.strip()}
    skip_dirs = EXCLUDED_DIRS | set(args.exclude)

    files = list(iter_js_files(root, exts, skip_dirs))
    if not files:
        print("no matching JavaScript files found")
        return 0

    tally = {"reordered": 0, "respaced": 0, "unchanged": 0, "skipped": 0}

    for path in files:
        rel = os.path.relpath(path)
        try:
            with open(path, "r", encoding="utf-8", newline="") as fh:
                src = fh.read()
        except (OSError, UnicodeDecodeError) as exc:
            print("skipped (read error)   %s: %s" % (rel, exc), file=sys.stderr)
            tally["skipped"] += 1
            continue
        try:
            out, counts, reordered = format_js(
                src, squeeze=not args.no_squeeze, reorder=not args.no_reorder
            )
        except JSSyntaxError as exc:
            print("skipped (scan failed)  %s: %s" % (rel, exc), file=sys.stderr)
            tally["skipped"] += 1
            continue

        if out == src:
            tally["unchanged"] += 1
            if not args.quiet:
                print("unchanged              %s" % rel)
            continue

        if reordered:
            verb = "reordered"
            detail = "  (" + ", ".join(
                "%s: %d" % (KIND_LABEL[k], counts[k])
                for k in sorted(counts, key=GROUP_ORDER.get)
            ) + ")"
        else:
            verb, detail = "respaced", ""

        if reordered and CLASS_DECL_RE.search(out):
            print("note: %s declares classes - verify nothing does `new X()` "
                  "above its class declaration (TDZ)" % rel, file=sys.stderr)

        if args.dry_run:
            print("would %s  %s%s" % (verb, rel, detail))
        else:
            if args.backup:
                shutil.copy2(path, path + ".bak")
            with open(path, "w", encoding="utf-8", newline="") as fh:
                fh.write(out)
            print("%-9s  %s%s" % (verb, rel, detail))
        tally[verb] += 1

    print(
        "\n%d file(s): %d reordered, %d respaced, %d unchanged, %d skipped"
        % (len(files), tally["reordered"], tally["respaced"],
           tally["unchanged"], tally["skipped"])
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())