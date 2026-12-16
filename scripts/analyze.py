"""Analyze a local TrackFlow CSV without exposing individual records."""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from services.api.app.incidents.service import InputError, analyze, export_csv


def display(report, filename):
    print("=" * 60)
    print("  TRACKFLOW  |  ANÁLISIS DE INCIDENCIAS")
    print(f"  Archivo: {filename}")
    print("=" * 60)
    for key, label in (("total", "Registros"), ("valid", "Válidos"), ("invalid", "Inválidos")):
        print(f"  {label:.<40} {report[key]:>6}")
    for key, label in (("errors", "MOTIVOS DE EXCLUSIÓN"), ("category", "CATEGORÍA"),
                       ("status", "ESTADO"), ("country", "PAÍS"), ("scores", "SATISFACCIÓN")):
        print(f"\n{label}")
        if not report[key]:
            print("  Sin incidencias de validación")
        for code, count in report[key].items():
            if key == "scores":
                code = f"Puntuación {code}"
            percent = ""
            if key in ("category", "status", "country"):
                percent = f"  {100 * count / max(report['valid'], 1):5.1f}%"
            print(f"  {code:.<40} {count:>6}{percent}")
    print(f"  Cierres puntuados: {report['scored']} de {report['status']['CLOSED']}")
    average = report["average"]
    print(f"  Media: {average:.2f} / 5.00" if average is not None else "  Media: sin datos")
    print("=" * 60)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv", type=Path)
    path = parser.parse_args().csv
    try:
        with path.open(encoding="utf-8-sig", newline="") as source:
            report = analyze(source)
        display(report, path.name if "@" not in path.name else "CSV")
        try:
            answer = input("¿Deseas exportar los resultados a CSV? [s / n] ")
        except EOFError:
            return
        if answer.strip().lower() in ("s", "y"):
            target = Path("results.csv")
            if target.exists() and target.samefile(path):
                raise InputError("El archivo de entrada coincide con results.csv.")
            target.write_text(export_csv(report), encoding="utf-8", newline="")
            print("Resumen guardado en results.csv")
    except InputError as error:
        parser.exit(1, f"Error: {error}\n")
    except OSError:
        parser.exit(1, "Error de archivo. Comprueba la ruta y los permisos.\n")


if __name__ == "__main__":
    main()
