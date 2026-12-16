"""TrackFlow incident validation and aggregate reporting. Never echo input fields."""
import csv
import io
import re
from collections import Counter
from datetime import date

FIELDS = ("incident_id", "date", "country", "customer_type", "tracking_number",
          "carrier", "category", "description", "status", "customer_email",
          "satisfaction_score")
CARRIERS = {"US": {"UPS", "FEDEX", "DHL_US"}, "ES": {"MRW", "SEUR", "DHL_ES", "LOCAL_ES"}}
CATEGORIES = ("LOST_PARCEL", "DELAYED_DELIVERY", "WRONG_ADDRESS", "RETURN_REQUEST", "DAMAGE")
STATUSES = ("OPEN", "CLOSED", "DISCARDED")


class InputError(ValueError):
    """Safe message for both console and HTTP."""


def problems(row, seen):
    identifier = row["incident_id"]
    if not re.fullmatch(r"TRF-[0-9]{6}", identifier):
        yield "Identificador inválido"
    else:
        index = int(identifier[4:])
        if seen[index]:
            yield "Identificador repetido"
        seen[index] = 1

    try:
        if not re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", row["date"]):
            raise ValueError
        date.fromisoformat(row["date"])
    except ValueError:
        yield "Fecha inválida"
    if row["customer_type"] not in ("B2B", "B2C"):
        yield "Tipo de cliente inválido"
    country = row["country"]
    if country not in CARRIERS:
        yield "País inválido"
    if not row["carrier"] or (country in CARRIERS and row["carrier"] not in CARRIERS[country]):
        yield "Transportista inválido para el país"
    if len(row["tracking_number"]) < 8:
        yield "Seguimiento inválido"
    if row["category"] not in CATEGORIES:
        yield "Categoría inválida"
    if len(row["description"]) < 5:
        yield "Descripción demasiado corta"
    if not re.fullmatch(r"[^@\s]+@[^@\s]+", row["customer_email"]):
        yield "Correo inválido"
    if row["status"] not in STATUSES:
        yield "Estado inválido"
    score = row["satisfaction_score"]
    if not score and row["status"] == "CLOSED":
        yield "Cierre sin puntuación"
    elif score and score not in ("1", "2", "3", "4", "5"):
        yield "Puntuación fuera de rango"


def analyze(source):
    try:
        return summarize(csv.reader(source, strict=True))
    except (UnicodeError, csv.Error):
        raise InputError("CSV ilegible. Comprueba la codificación UTF-8 y las comillas.") from None


def summarize(reader):
    header = next(reader, None)
    if not header:
        raise InputError("El archivo está vacío.")
    if len(header) != len(set(header)) or set(header) not in (set(FIELDS), set(FIELDS[:-1])):
        raise InputError("Cabecera incorrecta. Usa el CSV de TrackFlow separado por comas.")
    total = valid = 0
    errors = Counter()
    groups = {
        "category": dict.fromkeys(CATEGORIES, 0),
        "status": dict.fromkeys(STATUSES, 0),
        "country": dict.fromkeys(CARRIERS, 0),
    }
    scores = dict.fromkeys("12345", 0)
    # Six digits give a bounded key space, independent of the number of rows.
    seen = bytearray(1_000_000)
    for values in reader:
        total += 1
        if len(values) != len(header):
            errors["Número de columnas incorrecto"] += 1
            continue
        row = dict(zip(header, (value.strip() for value in values)))
        row.setdefault("satisfaction_score", "")
        issues = list(problems(row, seen))
        if issues:
            errors.update(issues)
            continue
        valid += 1
        for field, counts in groups.items():
            counts[row[field]] += 1
        if row["status"] == "CLOSED":
            scores[row["satisfaction_score"]] += 1
    if not total:
        raise InputError("El CSV contiene la cabecera pero ningún registro.")
    scored = sum(scores.values())
    points = sum(int(score) * count for score, count in scores.items())
    return dict(total=total, valid=valid, invalid=total-valid, errors=dict(errors),
                **groups, scores=scores, scored=scored,
                average=round(points / scored, 2) if scored else None)


def export_csv(report):
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(("metric", "value"))
    for name, value in report.items():
        if isinstance(value, dict):
            for key, count in value.items():
                writer.writerow((f"{name}.{key}", count))
        else:
            writer.writerow((name, value))
    return output.getvalue()
