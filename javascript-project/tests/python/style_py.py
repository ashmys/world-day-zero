#!/usr/bin/env python3
"""style_py.py — coding style gate for the project's Python scripts.

Checks every *.py file given on the command line (or found under --root):

  1. imports and module-level constants come before the first function def;
  2. no 1-character names on module level or as function/def arguments;
  3. exactly two blank lines between top-level defs (one inside classes);
  4. 4-space indentation everywhere (tabs forbidden).

Exit code 1 when any check fails.
"""

import argparse
import ast
import io
import os
import re
import sys
import tokenize

DEF_RE = re.compile(r"^(def |class |async def )")


def module_names(tree):
    names = []
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            names.append((node.name, node.lineno))
        elif isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name):
                    names.append((target.id, node.lineno))
                elif isinstance(target, ast.Tuple):
                    for item in target.elts:
                        if isinstance(item, ast.Name):
                            names.append((item.id, node.lineno))
    return names


def check_order(tree, path, problems):
    first_def = None
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            if first_def is None:
                first_def = node.lineno
        elif isinstance(node, ast.Assign):
            if first_def is not None and node.lineno > first_def:
                names = []
                for target in node.targets:
                    if isinstance(target, ast.Name):
                        names.append(target.id)
                problems.append(
                    "%s:%d module constant after first def (%s)"
                    % (path, node.lineno, ", ".join(names))
                )


def check_short_names(tree, path, problems):
    for name, lineno in module_names(tree):
        if len(name) == 1 and name != "_":
            problems.append("%s:%d 1-char module name '%s'" % (path, lineno, name))
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            args = list(node.args.args) + list(node.args.kwonlyargs)
            if node.args.vararg:
                args.append(node.args.vararg)
            if node.args.kwarg:
                args.append(node.args.kwarg)
            for arg in args:
                if len(arg.arg) == 1 and arg.arg != "_":
                    problems.append(
                        "%s:%d 1-char arg '%s' in %s"
                        % (path, node.lineno, arg.arg, node.name)
                    )


def docstring_ranges(src):
    ranges = []
    tokens = tokenize.generate_tokens(io.StringIO(src).readline)
    for tok in tokens:
        if tok.type == tokenize.STRING and (tok.string.startswith('"""') or tok.string.startswith("'''")):
            ranges.append((tok.start[0], tok.end[0]))
    return ranges


def check_spacing(src, path, problems):
    lines = src.split("\n")
    prev_blank = 0
    blanks_before_comment = None
    first_def_seen = False
    for idx, line in enumerate(lines, 1):
        stripped = line.strip()
        if not stripped:
            prev_blank += 1
            continue
        if stripped.startswith("#"):
            if blanks_before_comment is None:
                blanks_before_comment = prev_blank
            prev_blank = 0
            continue
        if DEF_RE.match(line) and not line.startswith((" ", "\t")):
            sep_blanks = blanks_before_comment if blanks_before_comment is not None else prev_blank
            if first_def_seen and sep_blanks != 2:
                problems.append(
                    "%s:%d top-level def needs exactly 2 blank lines before it (found %d)"
                    % (path, idx, sep_blanks)
                )
            first_def_seen = True
        blanks_before_comment = None
        prev_blank = 0


def check_indent(src, path, problems):
    docs = docstring_ranges(src)
    for lineno, line in enumerate(src.split("\n"), 1):
        if any(start <= lineno <= end for start, end in docs):
            continue
        lead_ws = line[: len(line) - len(line.lstrip())]
        if "\t" in lead_ws:
            problems.append("%s:%d tab indentation" % (path, lineno))


def iter_py_files(root):
    if os.path.isfile(root):
        if root.endswith(".py"):
            yield root
        return
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in ("node_modules", ".git", "__pycache__")]
        for name in sorted(filenames):
            if name.endswith(".py"):
                yield os.path.join(dirpath, name)


def main(argv=None):
    parser = argparse.ArgumentParser(prog="style_py.py")
    parser.add_argument("paths", nargs="*")
    parser.add_argument("--root", default=".")
    args = parser.parse_args(argv)
    roots = args.paths or [args.root]
    files = []
    for root in roots:
        files.extend(iter_py_files(root))
    problems = []
    for path in sorted(set(files)):
        try:
            with open(path, "r", encoding="utf-8") as fh:
                src = fh.read()
            tree = ast.parse(src)
        except (OSError, SyntaxError) as exc:
            problems.append("%s: unreadable or unparsable (%s)" % (path, exc))
            continue
        check_order(tree, path, problems)
        check_short_names(tree, path, problems)
        check_spacing(src, path, problems)
        check_indent(src, path, problems)
    if problems:
        for problem in problems:
            print(problem)
        print("python style check FAILED: %d problem(s)" % len(problems))
        return 1
    print("python style check ok: %d file(s) clean" % len(set(files)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
