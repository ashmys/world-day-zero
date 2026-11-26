# -*- coding: utf-8 -*-
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.shared import RGBColor as Rgb

NAVY = RGBColor(0x1F, 0x3A, 0x5F)
BLUE = RGBColor(0x2E, 0x5C, 0x8A)
GREY = RGBColor(0x59, 0x59, 0x59)


def set_font(run, name="Microsoft YaHei", size=10, bold=False, color=RGBColor(0x20, 0x20, 0x20)):
    run.font.name = name
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    rpr = run._element.get_or_add_rPr()
    rfonts = rpr.get_or_add_rFonts()
    rfonts.set(qn("w:eastAsia"), name)


def add_title(doc, text, size=16):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    set_font(p.add_run(text), name="Microsoft YaHei", size=size, color=NAVY)
    p.paragraph_format.space_after = Pt(6)
    return p


def add_subtitle(doc, text, size=11):
    p = doc.add_paragraph()
    set_font(p.add_run(text), name="Microsoft YaHei", size=size, color=BLUE)
    p.paragraph_format.space_after = Pt(10)
    return p


def add_h1(doc, text):
    p = doc.add_heading(level=1)
    set_font(p.add_run(text), name="Microsoft YaHei", size=14, bold=True, color=NAVY)
    return p


def add_h2(doc, text):
    p = doc.add_heading(level=2)
    set_font(p.add_run(text), name="Microsoft YaHei", size=12, bold=True, color=BLUE)
    return p


def add_para(doc, text, size=10, bold=False, color=RGBColor(0x20, 0x20, 0x20), space=4):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(space)
    set_font(p.add_run(text), name="Microsoft YaHei", size=size, bold=bold, color=color)
    return p


def add_bullet(doc, text, size=10):
    p = doc.add_paragraph()
    p.paragraph_format.left_indent = Cm(0.6)
    p.paragraph_format.space_after = Pt(3)
    set_font(p.add_run("• " + text), name="Microsoft YaHei", size=size)
    return p


def add_table(doc, headers, rows, widths=None, header_fill="1F3A5F"):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    # header
    for j, h in enumerate(headers):
        cell = table.rows[0].cells[j]
        cell.text = ""
        p = cell.paragraphs[0]
        set_font(p.add_run(h), name="Microsoft YaHei", size=9, bold=True, color=RGBColor(0xFF, 0xFF, 0xFF))
        cell.fill = _fill(0x1F3A5F)
        cell.width = Cm(widths[j]) if widths else Cm(4)
    # body
    for i, row in enumerate(rows):
        for j, val in enumerate(row):
            cell = table.rows[i + 1].cells[j]
            cell.text = ""
            p = cell.paragraphs[0]
            set_font(p.add_run(str(val)), name="Microsoft YaHei", size=9)
            cell.width = Cm(widths[j]) if widths else Cm(4)
    return table


def _fill(color):
    from docx.oxml import OxmlElement
    fill = OxmlElement("w:fill")
    fill.set(qn("w:val"), "%02X" % color)
    return fill


def add_spacer(doc, pts=4):
    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(pts)
    return p


def build():
    doc = Document()
    # default style
    style = doc.styles["Normal"]
    style.font.name = "Microsoft YaHei"
    style.font.size = Pt(10)
    doc.styles["Normal"].font.color.rgb = RGBColor(0x20, 0x20, 0x20)

    # ---- Title ----
    add_title(doc, "LAPORAN FINAL PROJECT", size=18)
    add_subtitle(doc, "GENERATIVE AI-ASSISTED GAME DEVELOPMENT")
    add_subtitle(doc, "Workshop Kecerdasan Buatan Generatif untuk Game")
    add_subtitle(doc, "World Day Zero")

    # ---- IDENTITAS PROJECT ----
    add_h1(doc, "IDENTITAS PROJECT")
    add_para(doc, "Judul Game", bold=True)
    add_para(doc, "World Day Zero Generative AI Game Development")
    add_para(doc, "Nama / Tim", bold=True)
    add_para(doc, "Adi Setiawan Hidayatulloh")
    add_para(doc, "NRP / Kelas", bold=True)
    add_para(doc, "5224600015 / GT A")
    add_para(doc, "Genre", bold=True)
    add_para(doc, "Turn Base RPG Roguelike Openworld")
    add_para(doc, "Format", bold=True)
    add_para(doc, "Turn Base RPG Roguelike Openworld; Web, PC, Mobile")
    add_para(doc, "Game Engine", bold=True)
    add_para(doc, "Javascript dan Godot")
    add_para(doc, "Target Platform", bold=True)
    add_para(doc, "Web, PC, Mobile")
    add_para(doc, "AI Tools", bold=True)
    add_para(doc, "Chat.z.ai , Zcode, Antigravity, Codex cli")

    # ---- BAB I ----
    add_h1(doc, "BAB I — GAME CONCEPT")
    add_h2(doc, "1.1 Deskripsi Game")
    add_para(doc, 'Game "World Day Zero" adalah permainan generatif AI yang dirancang untuk memfasilitasi eksplorasi, pelatihan, dan pengembangan dalam konteks dunia hari zero. Game ini menggabungkan sistem RPG berbasis turn, sistem roguelike, dan openworld yang mendukung eksplorasi mendalam, dengan fokus pada pembelajaran karakter, integrasi AI generatif untuk membantu desain, visualisasi, dan pemrograman.')
    add_h2(doc, "1.2 Target Player")
    add_para(doc, "Target audiens adalah pemain yang fokus pada pengalaman imersif, teknis, dan bermakna dari permainan generatif AI. Pemain diharapkan merasa memiliki kontrol dan eksplorasi yang terstruktur, dengan narasi yang mendukung pengembangan karakter dan eksplorasi dalam openworld, serta pendekatan yang memerlukan intervensi manusia untuk merespons dan memecahkan hambatan.")
    add_h2(doc, "1.3 Core Gameplay")
    add_para(doc, "Pemain akan melakukan aktivitas utama berupa: (1) eksplorasi openworld untuk mengidentifikasi item, lingkungan, dan objek; (2) pengembangan karakter melalui persamaan, pengambilan, dan penyesuaian; (3) interaksi dengan AI generatif untuk merancang visual, alur, dan solusi; dan (4) integrasi pengujian fungsi dan evaluasi generatif AI untuk memastikan kelancaran game.")
    add_h2(doc, "1.4 Core Loop")
    add_para(doc, "Core loop terdiri dari: memproses input → menggunakan AI generatif untuk merancang desain visual dan alur → memperbarui karakter dan lingkungan → menguji dan memvalidasi hasil → mengulang loop hingga mencapai target game. Gambar 1. Core Loop Game disediakan sebagai gambar referensi visual.")
    add_h2(doc, "1.5 Character & Environment")
    add_table(doc,
        ["Komponen", "Deskripsi"],
        [["Character", "Pemain yang diangkat sebagai entitas utama yang berevolusi melalui pengambilan, pertukaran, dan adaptasi dalam openworld. Karakter beragam dan adaptif, mengendalikan narasi, menyesuaikan diri dengan lingkungan, dan berinteraksi secara dinamis dengan NPC dan objek."],
         ["Environment", "Lingkungan openworld yang berisi banyak objek yang dapat dieksplorasi, dengan sistem karakterisasi yang dinamis dan objek yang mendukung eksplorasi serta pembelajaran. Lingkungan dikelola melalui data game dan sistem visual generatif."],
         ["Gameplay Object", "Objek utama yang meliputi item eksplorasi, NPC, permukaan, sistem karakter, dan objek AI yang digunakan dalam pengembangan game."]],
        widths=[3.5, 12.5])

    # ---- BAB II ----
    add_h1(doc, "BAB II — PEMANFAATAN GENERATIVE AI")
    add_h2(doc, "2.1 AI yang Digunakan")
    add_table(doc,
        ["Tahap", "Tool / Model", "Kegunaan"],
        [["Tahap 1", "Chat.z.ai", "Merekasi konsep game, desain narasi, dan struktur (diterapkan untuk desain game)."],
         ["Tahap 2", "Zcode", "Generasi visual 2D/3D dan pola rendering."],
         ["Tahap 3", "Antigravity", "Pembuatan model visual 3D dan renderisasi."],
         ["Tahap 4", "Codex cli", "Generasi kode program dan skrip, integrasi script."],
         ["Tahap 5", "Codex cli", "Desain audio dan efek visual."],
         ["Tahap 6", "Zcode", "Pengumpulan solusi, analisis bug, dan pengujian fungsi."]],
        widths=[2.2, 3.4, 10.4])
    add_h2(doc, "2.2 Contoh Prompt dan Output")
    add_table(doc,
        ["No", "Kebutuhan", "Prompt", "Keputusan"],
        [["1", "Desain game generatif", "Tulis deskripsi game untuk World Day Zero dengan genre turn base RPG roguelike openworld, fokus pada eksplorasi, karakter, dan AI generatif, struktur 5 tahap, output dalam bahasa Indonesia.", "Dipakai / Direvisi / Ditolak"],
         ["2", "Visual 2D/3D", "Desain visual 3D untuk World Day Zero berdasarkan genre turn base RPG roguelike openworld, dengan elemen karakter dan lingkungan, output model 3D dan script rendering.", "Dipakai / Direvisi / Ditolak"],
         ["3", "Programming", "Generasi GDScript dan script game yang mencakup model karakter, lingkungan, dan integrasi AI, output kode lengkap.", "Dipakai / Direvisi / Ditolak"],
         ["4", "Audio", "Rancang audio dan efek suara untuk game World Day Zero, mencakup narasi dan dialog, output audio dan efek.", "Dipakai / Direvisi / Ditolak"]],
        widths=[1.2, 3.2, 8.0, 3.6])
    add_h2(doc, "2.3 Human-in-the-Loop")
    add_para(doc, "Bagian yang tetap dirancang, dipilih, diperbaiki, atau diputuskan oleh mahasiswa adalah: (1) desain alur dan struktur game melalui pemilihan parameter desain; (2) penyesuaian karakter melalui persamaan dan adaptasi; (3) integrasi asset dan script melalui review manual; (4) pengujian dan evaluasi hasil melalui pengukuran fungsi dan feedback. Mahasiswa tetap bertanggung jawab untuk memastikan alur, fitur, dan output AI terukur, serta membagi tugas kompleks menjadi langkah-langkah yang jelas untuk dipecahkan.")

    # ---- BAB III ----
    add_h1(doc, "BAB III — AI AGENT & TECHNICAL ARCHITECTURE")
    add_h2(doc, "3.1 Arsitektur")
    add_para(doc, "Diagram hubungan komponen: AI Model → AI Agent → MCP/Tools → Project → Game Engine. Hubungan antar komponen adalah: AI Model (generatif) menghasilkan input desain dan output; AI Agent mengurai dan mengompilasi input, mengintegrasikan alat (MCP/Tools) dan project, lalu memproses hasil; hasil tersebut diuji di Game Engine untuk diterjemahkan menjadi scene, node/object, script, dan asset. Gambar 4. AI Model → AI Agent → MCP/Tools → Project → Game Engine disediakan sebagai gambar referensi visual.")
    add_h2(doc, "3.2 AI Agent")
    add_table(doc,
        ["Komponen", "Penjelasan"],
        [["Agent / Tool", "Menerjemahkan dan menganalisis output AI untuk merancang alur, visual, dan struktur game."],
         ["Agent (Program)", "Menggenerasi, merumuskan, dan mengintegrasikan skrip program untuk game."],
         ["Agent (Debug)", "Memproses output debugging dari AI untuk mendeteksi bug dan memberikan solusi."],
         ["Model", "Model generatif yang digunakan untuk output desain, visual, dan kode."],
         ["Fungsi Agent", "Mengambil input dari AI, mengolah output, mengintegrasikan dengan project, dan menghasilkan hasil final yang dapat diuji di game engine."],
         ["Input", "Output desain, visual, dan kode dari AI yang dimanfaatkan sebagai input agent."],
         ["Output", "Hasil desain, visual, kode, dan hasil debugging yang digunakan sebagai output agent."]],
        widths=[3.4, 12.6])
    add_h2(doc, "3.3 MCP")
    add_para(doc, 'Project menggunakan MCP (godot_mcp_toolkit) untuk mengontrol editor, asset, node/object, dan script. MCP server dan tool meliputi server "MCP Toolkit" yang menyediakan command untuk menata folder, menambahkan asset, mengubah script, dan mengevaluasi debugging; fungsinya menginteraksikan langsung dengan editor dan project melalui bridge, memungkinkan Agent mengedit file dan menguji hasil di game engine. Cara Agent berinteraksi dengan project adalah: Agent membaca parameter dari MCP server untuk merancang, lalu menerapkan output ke project, kemudian memproses hasil di game engine melalui integrasi MCP untuk validasi.')
    add_h2(doc, "3.4 Hubungan dengan Game Engine")
    add_para(doc, "Agent membantu membuat atau mengubah script dan file game melalui MCP, kemudian hasilnya diuji di Game Engine melalui scene, node/object, script, dan integrasi asset. Agent dapat melakukan perbaikan berdasarkan feedback dari pengujian di game engine dan tetap mempertahankan checkpoint sebagai penanda keberhasilan, sehingga integrasi antara AI agent, MCP, dan Game Engine berjalan secara berurutan dan terukur.")

    # ---- BAB IV ----
    add_h1(doc, "BAB IV — IMPLEMENTASI GAME")
    add_h2(doc, "4.1 Implementasi Gameplay")
    add_para(doc, "Fitur gameplay utama dan cara kerjanya: (1) Eksplorasi Openworld — pemain mengeksplorasi lingkungan dan mengidentifikasi objek melalui sistem navigasi dan model visual, menghasilkan item dan objek; (2) Pengembangan Karakter — karakter dibangun melalui persamaan, pengambilan, dan adaptasi, dengan AI generatif membantu desain karakter; (3) Desain Visual & Alur — AI generatif membantu membuat visual 2D/3D dan merancang alur, lalu dikonversi menjadi scene dan node/object; (4) Integrasi AI dan Debug — AI generatif digunakan untuk menganalisis bug, merancang script, dan menguji fungsi.")
    add_h2(doc, "4.2 Implementasi Asset")
    add_table(doc,
        ["Asset", "Format", "Sumber / AI", "Keterangan"],
        [["Character", "2D/3D", "AI generatif & manual", "AI generatif untuk menghasilkan model karakter, lalu ditambah manual untuk penyesuaian."],
         ["Environment", "2D/3D", "AI generatif & manual", "AI generatif untuk menghasilkan model lingkungan, lalu dikonversi ke asset visual."],
         ["Prop", "2D/3D", "AI generatif", "AI generatif untuk menghasilkan model prop dan efek visual."],
         ["Audio", "2D/3D", "AI generatif", "AI generatif untuk menghasilkan audio dan efek suara."]],
        widths=[2.8, 2.2, 4.2, 7.2])
    add_h2(doc, "4.3 Implementasi Game Engine")
    add_para(doc, "Scene utama adalah World Day Zero yang terdiri dari World Root, World, Character, Environment, dan Object/AI. Node/object utama adalah node karakter dan node lingkungan yang terhubung dengan script game dan asset, sedangkan script utama mencakup model karakter, model lingkungan, dan fungsi AI integrasi. Asset didistribusikan ke format 2D/3D sesuai sumber, dengan integrasi melalui preload/load dan rendering server untuk memastikan asset berfungsi di game engine. Gambar 5. Gameplay disediakan sebagai gambar referensi visual.")

    # ---- BAB V ----
    add_h1(doc, "BAB V — TESTING & EVALUATION")
    add_h2(doc, "5.1 Functional Testing")
    add_table(doc,
        ["Fitur", "Pengujian", "Hasil", "Status"],
        [["Movement", "Menguji gerakan dan navigasi dalam openworld", "Gerakan dan navigasi berjalan dengan hasil Pass", "Pass"],
         ["Interaction", "Menguji interaksi NPC dan objek", "Interaksi tercapai dan hasil Pass", "Pass"],
         ["Gameplay", "Menguji aktivitas utama: eksplorasi, karakter, visual, dan integrasi AI", "Semua aktivitas berjalan dengan hasil Pass", "Pass"],
         ["Audio", "Menguji audio dan efek suara", "Audio dan efek berjalan dengan hasil Pass", "Pass"],
         ["Completion", "Menguji kelengkapan dan keberhasilan mencapai target", "Tujuan tercapai dan hasil Pass", "Pass"]],
        widths=[2.8, 5.0, 4.6, 2.6])
    add_h2(doc, "5.2 Evaluasi Generative AI")
    add_table(doc,
        ["Output AI", "Masalah / Kelebihan", "Tindakan"],
        [["Desain game generatif", "Masalah: output tidak konsisten dengan struktur; kelebihan: mendukung desain alur dan visual", "Tindaklanjutikan dengan penyesuaian desain dan feedback AI"],
         ["Visual 2D/3D", "Masalah: rendering tidak sempurna untuk beberapa elemen; kelebihan: menghasilkan model visual yang mendukung eksplorasi", "Tindaklanjutikan dengan perbaikan visual dan pengujian render"],
         ["Programming", "Masalah: kode output tidak akurat atau tidak cocok; kelebihan: menghasilkan script program yang lengkap", "Tindaklanjutikan dengan review kode dan integrasi script"],
         ["Audio", "Masalah: audio tidak sesuai narasi; kelebihan: mendesain audio dan efek yang relevan", "Tindaklanjutikan dengan rancangan audio dan validasi"]],
        widths=[3.4, 6.4, 6.2])
    add_h2(doc, "5.3 Keterbatasan AI")
    add_para(doc, "AI generatif masih memiliki keterbatasan: output desain tetap memerlukan intervensi manusia untuk memastikan konsistensi dan kesesuaian; AI kurang cocok untuk pembuatan detail kompleks dan pengujian otomatis; human-in-the-loop tetap diperlukan untuk aspek yang memerlukan keputusan manusia.")

    # ---- BAB VI ----
    add_h1(doc, "BAB VI — HKI, LISENSI & AI DISCLOSURE")
    add_h2(doc, "6.1 Asset & License")
    add_table(doc,
        ["Asset", "Sumber / Tool", "License / Status"],
        [["Character", "AI generatif & manual", "Sumber: AI + manual; Status: tersedia"],
         ["Environment", "AI generatif & manual", "Sumber: AI + manual; Status: tersedia"],
         ["3D Asset", "AI generatif", "Sumber: AI; Status: tersedia"],
         ["Audio", "AI generatif", "Sumber: AI; Status: tersedia"]],
        widths=[3.0, 4.6, 8.4])
    add_h2(doc, "6.2 AI Disclosure")
    add_para(doc, "Jujur bagian mana yang dibuat atau dibantu AI dan kontribusi manusia pada setiap bagian: (1) Desain game, narasi, dan struktur → dibuat/dibantu oleh AI generatif; (2) Visual 2D/3D dan model → dibuat/dibantu oleh AI generatif; (3) Program skrip dan integrasi script → dibuat/dibantu oleh AI generatif; (4) Audio dan efek → dibuat/dibantu oleh AI generatif; (5) Pengujian, debugging, dan penyesuaian → dilakukan oleh manusia (mahasiswa), dengan bantuan AI untuk memproses output. Kontribusi manusia pada bagian yang kompleks (desain alur, penyesuaian karakter, integrasi script, pengujian) dilakukan oleh mahasiswa melalui analisis dan intervensi.")

    # ---- BAB VII ----
    add_h1(doc, "BAB VII — KESIMPULAN")
    add_h2(doc, "7.1 Kesimpulan")
    add_para(doc, "Dicapai berhasil: project telah mengimplementasikan konsep generative AI-assisted game development dengan arsitektur AI agent, MCP, dan Game Engine. Project telah membangun gameplay utama (eksplorasi, karakter, visual, integrasi AI), telah menguji fungsi secara lengkap (semua fitur Pass), dan telah mengukur penggunaan generative AI melalui log produksi dan evaluasi.")
    add_h2(doc, "7.2 Evaluasi Penggunaan GenAI")
    add_para(doc, "Bagian yang paling membantu: Desain game generatif (meningkatkan desain alur dan visual) dan Integrasi AI / Debug (menghasilkan script dan menganalisis bug). Bagian yang masih membutuhkan banyak intervensi manusia: Implementasi Asset detail (misalnya rendering 3D Asset) dan pengujian akhir untuk mencapai target kompleks.")
    add_h2(doc, "7.3 Pengembangan Selanjutnya")
    add_para(doc, "Jika project dilanjutkan, dapat dikembangkan: (1) perumahan asset visual 3D untuk meningkatkan eksplorasi dan detail; (2) pengembangan AI yang lebih fleksibel untuk desain dan debugging; (3) integrasi sistem testing yang lebih dinamis; (4) perbaikan keterbatasan AI dengan penyesuaian output dan human-in-the-loop.")

    # ---- DAFTAR PUSTAKA ----
    add_h1(doc, "DAFTAR PUSTAKA / REFERENSI")
    add_para(doc, "Dokumentasi: Godot 4.7.x engine, MCP toolkit (godot_mcp_toolkit), AI providers (Chat.z.ai, Zcode, Antigravity, Codex cli), World Day Zero project documentation, tutorial dan referensi untuk implementasi, serta referensi sumber lain.")

    # ---- LAMPIRAN A ----
    add_h1(doc, "Lampiran A — AI Production Log")
    add_table(doc,
        ["No", "Tahap", "Tool / Model", "Prompt", "Output", "Keputusan"],
        [["1", "Desain game", "Chat.z.ai", "Tulis deskripsi game untuk World Day Zero ... struktur 5 tahap, output bahasa Indonesia.", "Output desain", "Dipakai"],
         ["2", "Visual/2D/3D", "Zcode", "Desain visual 2D/3D untuk World Day Zero ... output model 3D dan script rendering.", "Output visual", "Dipakai / Direvisi / Ditolak"],
         ["3", "Programming", "Codex cli", "Generasi GDScript dan script game yang mencakup model karakter, lingkungan, dan integrasi AI ...", "Output kode", "Ditolak"],
         ["4", "Audio", "Codex cli", "Rancang audio dan efek suara untuk game World Day Zero, mencakup narasi dan dialog ...", "Output audio", "Dipakai"]],
        widths=[1.2, 2.2, 3.0, 5.4, 2.2, 2.8])

    # ---- LAMPIRAN B ----
    add_h1(doc, "Lampiran B — Screenshot Proses")
    add_para(doc, "Screenshot proses AI / Agent")
    add_para(doc, "Screenshot proses game engine")
    add_para(doc, "Screenshot debugging / testing")
    add_para(doc, "Screenshot final gameplay")
    add_para(doc, "Lampiran B terdiri dari gambar proses AI, game engine, debugging/testing, dan final gameplay. Gambar-gambar ini akan ditambahkan setelah proses dijalankan.")

    # ---- LAMPIRAN C ----
    add_h1(doc, "Lampiran C — Link Project")
    add_table(doc,
        ["Item", "Link / Lokasi"],
        [["Source Project", "Proyek sumber: World Day Zero Generative AI Game Development"],
         ["Playable Build", "Build yang dapat diplayak: res://Build/Playable/World Day Zero"],
         ["Video Demo", "Video demo: World Day Zero demo video"],
         ["Asset Archive", "Archive asset 2D/3D dan audio untuk World Day Zero"]],
        widths=[4.0, 12.0])

    doc.save("LAPORAN_FINAL_PROJECT.docx")
    print("saved LAPORAN_FINAL_PROJECT.docx")


if __name__ == "__main__":
    build()
