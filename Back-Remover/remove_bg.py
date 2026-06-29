"""
remove_bg.py
============
Quita el fondo de todas las imagenes en una carpeta
(.webp, .jpg, .jpeg, .png, .bmp, .tiff)
y las exporta como .png con fondo transparente en una subcarpeta /png.

Uso:
    python remove_bg.py <ruta_carpeta>

Ejemplo:
    python remove_bg.py C:/Users/Yo/Imagenes/sprites

Dependencias:
    pip install rembg pillow onnxruntime
"""

import sys
import os
from pathlib import Path
from PIL import Image
from rembg import remove

# Forzar UTF-8 en la salida para nombres de archivo con caracteres especiales
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def safe_print(*args, **kwargs):
    """Print que no falla con caracteres fuera del codec de la consola."""
    try:
        print(*args, **kwargs)
    except UnicodeEncodeError:
        text = " ".join(str(a) for a in args)
        print(text.encode("ascii", errors="replace").decode("ascii"), **kwargs)


def process_folder(input_dir: str) -> None:
    input_path = Path(input_dir).resolve()

    if not input_path.exists():
        safe_print(f"[ERROR] La carpeta no existe: {input_path}")
        sys.exit(1)

    if not input_path.is_dir():
        safe_print(f"[ERROR] La ruta no es una carpeta: {input_path}")
        sys.exit(1)

    # Subcarpeta de salida
    output_path = input_path / "png"
    output_path.mkdir(exist_ok=True)

    SUPPORTED_EXTENSIONS = {".webp", ".jpg", ".jpeg", ".png", ".bmp", ".tiff", ".tif"}
    webp_files = sorted(
        f for f in input_path.iterdir()
        if f.is_file() and f.suffix.lower() in SUPPORTED_EXTENSIONS
    )

    if not webp_files:
        safe_print(f"[!] No se encontraron imagenes compatibles en: {input_path}")
        safe_print(f"    Formatos soportados: {', '.join(sorted(SUPPORTED_EXTENSIONS))}")
        return

    safe_print(f"\nCarpeta de entrada : {input_path}")
    safe_print(f"Carpeta de salida  : {output_path}")
    safe_print(f"Imagenes encontradas: {len(webp_files)}\n")

    ok_count = 0
    err_count = 0

    for idx, webp_file in enumerate(webp_files, start=1):
        output_file = output_path / (webp_file.stem + ".png")

        # Saltar si ya fue procesada
        if output_file.exists():
            safe_print(f"[{idx}/{len(webp_files)}] Saltando (ya existe): {webp_file.name[:60]}")
            ok_count += 1
            continue

        safe_print(f"[{idx}/{len(webp_files)}] Procesando: {webp_file.name[:60]} ...", end=" ", flush=True)

        try:
            with Image.open(webp_file) as img:
                img_rgba = img.convert("RGBA")
                result = remove(img_rgba)

            result.save(output_file, format="PNG")
            safe_print(f"OK")
            ok_count += 1

        except Exception as e:
            safe_print(f"ERROR: {e}")
            err_count += 1

    safe_print(f"\nListo! {ok_count} OK, {err_count} errores. Resultados en: {output_path}")


def main() -> None:
    if len(sys.argv) < 2:
        safe_print("Uso: python remove_bg.py <ruta_carpeta>")
        safe_print("Ejemplo: python remove_bg.py C:/Imagenes/sprites")
        sys.exit(1)

    folder = sys.argv[1]
    process_folder(folder)


if __name__ == "__main__":
    main()
