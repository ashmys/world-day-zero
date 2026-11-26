# -*- coding: utf-8 -*-
from docx import Document
d = Document(r"C:\Users\Ash\Documents\_Storage\Projects\Godot\Projects\world-day-zero\LAPORAN_FINAL_PROJECT.docx")
for i, t in enumerate(d.tables):
    print("=== table", i, "===")
    for r in t.rows:
        cells = [c.text.replace("\n", " ") for c in r.cells]
        print(" | ".join(cells))
    print()
