"""Copy existing files into the new folder, without modifying the old one."""
import argparse
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("--source", default=r"E:\ISL_Sign_Recognition\ISL_Sign_Recognition")
parser.add_argument("--dataset", action="store_true", help="Also copy training images")
args = parser.parse_args()
source = Path(args.source)

if source.resolve() == ROOT.resolve():
    raise SystemExit("Choose the old project folder, not this new project.")
names = ("sign_model.keras", "labels.json")
if not all((source / name).is_file() for name in names):
    raise SystemExit(f"Model or labels missing in {source}. Check --source.")
if any((ROOT / "models" / name).exists() for name in names):
    raise SystemExit("Models folder already contains files. No files were overwritten.")
if args.dataset and not (source / "dataset").is_dir():
    raise SystemExit("Dataset folder not found in the old project.")
for name in names:
    shutil.copy2(source / name, ROOT / "models" / name)
    print("Copied:", name)
for name in ("accuracy.png", "loss.png"):
    if (source / name).is_file() and not (ROOT / "results" / name).exists():
        shutil.copy2(source / name, ROOT / "results" / name)
if args.dataset:
    shutil.copytree(source / "dataset", ROOT / "dataset", dirs_exist_ok=True,
                    copy_function=lambda s, d: d if Path(d).exists() else shutil.copy2(s, d))
    print("Dataset copied.")
print("Done. Your original project files were not modified.")
