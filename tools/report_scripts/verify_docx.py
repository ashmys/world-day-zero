# -*- coding: utf-8 -*-
from docx import Document

doc = Document(r"C:\Users\Ash\Documents\_Storage\Projects\Godot\Projects\world-day-zero\LAPORAN_FINAL_PROJECT.docx")

print("--- Paragraph count:", len(doc.paragraphs))
print("--- Headings:")
for p in doc.paragraphs:
    if p.style is not None and p.style.name.startswith(("Heading", "Title")):
        print("  ", p.style.name, "|", p.text)

print("--- Tables:")
for i, t in enumerate(doc.tables):
    print(" table", i, "rows=", len(t.rows), "cols=", len(t.columns))

# spot check text
full = "\n".join(p.text for p in doc.paragraphs)
for probe in ["LAPORAN FINAL PROJECT", "GENERATIVE AI-ASSISTED GAME DEVELOPMENT",
               "World Day Zero", "Adi Setiawan Hidayatulloh", "5224600015 / GT A",
               "Turn Base RPG Roguelike Openworld", "Javascript dan Godot", "World Day Zero",
               "BAB I", "BAB II", "BAB III", "BAB IV", "BAB V", "BAB VI", "BAB VII",
               "AI Production Log", "Screenshot", "Link Project", "5.1 Functional Testing",
               "5.2 Evaluasi Generative AI", "5.3 Keterbatasan AI"]:
    if probe not in full:
        print("MISSING:", probe)
print("probe check done")
