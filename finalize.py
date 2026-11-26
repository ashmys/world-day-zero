import os
import shutil

ROOT = r"C:\Users\Ash\Documents\_Storage\Projects\Godot\Projects\world-day-zero"

def rmd(p):
    if os.path.isdir(p):
        for r, d, fs in os.walk(p):
            for f in fs:
                os.remove(os.path.join(r, f))
        if r != p:
            os.rmdir(p)

# 1) tidy scripts/
for n in ["build_laporan.py", "verify_docx.py", "dump_tables.py"]:
    p = os.path.join(ROOT, "scripts", n)
    if os.path.exists(p):
        shutil.move(p, p)

# 2) tidy deliverables/
d = os.path.join(ROOT, "deliverables")
if os.path.isdir(d):
    rmd(d)
for n in ["LAPORAN_FINAL_PROJECT.docx", "Laporan_Workshop_AI_Games.md"]:
    shutil.move(os.path.join(ROOT, n), os.path.join(d, n))

# 3) remove scratch/QA temp files from root
for n in [
    "probe.ps1", "_extract_odt.py", "_extract.ps1", "_extract2.ps1",
    "_make_laporan.ps1", "_make_odt.ps1", "_make_odt2.ps1", "_make_odt3.ps1",
    "_probe.ps1", "_probe_err.txt", "_probe_out.txt", "_write_test.txt",
    "_tmp_travel_dbg.txt", "_tmp_travel.txt", "_tmp_travel2.txt",
    "_unzip.ps1", "adv.txt", "bgm.txt", "interact.txt", "loadall.txt",
    "mods.txt", "run_results.out", "run_out_try1.txt", "run_out_try2.txt",
    "run_scene_helper.ps1", "run_scene_report.txt", "run_scene_stderr.txt",
    "run_scene_stdout.txt", "run_scene.ps1", "run_smoke_cmd.txt",
    "run_smoke.out", "run_smoke2.out", "run_smoke3.out", "run_smoke4.out",
    "Smoke.err", "smoke.txt", "smoke2.out", "smoke3.out", "smoke4.out",
    "tour.txt", "travel.out", "travel.txt", "travel.out",
]:
    p = os.path.join(ROOT, n)
    if os.path.exists(p):
        os.remove(p)

# 4) remove stray root helper files
for n in ["organize.py"]:
    if os.path.exists(os.path.join(ROOT, n)):
        os.remove(os.path.join(ROOT, n))

print("finalized")
