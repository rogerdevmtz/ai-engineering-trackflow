import csv
import io
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from services.api.app.main import app
from services.api.app.incidents.service import FIELDS, analyze, export_csv

SAMPLE = Path(__file__).resolve().parents[3] / "scripts" / "incidents-trackflow.csv"


def sample_csv(*changes, fields=FIELDS):
    with SAMPLE.open(encoding="utf-8", newline="") as stream:
        base = next(csv.DictReader(stream))
    out = io.StringIO()
    writer = csv.DictWriter(out, fields, extrasaction="ignore")
    writer.writeheader()
    for index, change in enumerate(changes):
        record = dict(base, incident_id=f"TRF-{index:06d}", status="OPEN", satisfaction_score="")
        writer.writerow(record | change)
    return out.getvalue()


class IncidentTests(unittest.TestCase):
    def test_reference(self):
        with SAMPLE.open(encoding="utf-8", newline="") as stream:
            report = analyze(stream)
        self.assertEqual((report["total"], report["valid"], report["invalid"]), (100, 95, 5))
        self.assertEqual(report["category"], dict(LOST_PARCEL=14, DELAYED_DELIVERY=38,
                         WRONG_ADDRESS=19, RETURN_REQUEST=17, DAMAGE=7))
        self.assertEqual(report["status"], dict(OPEN=29, CLOSED=52, DISCARDED=14))
        self.assertEqual(report["country"], dict(US=50, ES=45))
        self.assertEqual(report["scores"], dict(zip("12345", [6, 11, 15, 14, 6])))
        self.assertEqual((report["scored"], report["average"]), (52, 3.06))
        self.assertEqual(report["errors"], dict.fromkeys([
            "Seguimiento inválido", "Transportista inválido para el país",
            "Categoría inválida", "Correo inválido", "Cierre sin puntuación"], 1))
        self.assertNotIn("@", export_csv(report))

    def test_cli_and_api(self):
        client = TestClient(app)
        url = "/api/incidents/results/export"
        self.assertEqual(client.get(url).status_code, 404)

        def upload():
            return client.post("/api/incidents/analyze", files={"file": (SAMPLE.name, SAMPLE.read_bytes())})

        response = upload()
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("@", response.text)
        self.assertEqual(response.json()["valid"], 95)
        download = client.get(url)
        self.assertIn("results.csv", download.headers["content-disposition"])
        self.assertEqual(download.text, export_csv(response.json()))
        rows = list(csv.reader(io.StringIO(download.text)))
        self.assertEqual(rows[0], ["metric", "value"])
        self.assertEqual(len(rows[1:]), len({key for key, value in rows[1:]}))
        self.assertEqual(dict(rows[1:])["average"], "3.06")
        self.assertEqual(TestClient(app).get(url).status_code, 404)
        upload()
        self.assertEqual(client.get(url, headers={"If-Match": response.headers["etag"]}).status_code, 412)
        with tempfile.TemporaryDirectory() as folder:
            for answer in ("n", "s"):
                run = subprocess.run([sys.executable, "-B", "-X", "utf8", SAMPLE.with_name("analyze.py"), SAMPLE],
                                     input=answer+"\n", text=True, encoding="utf-8", cwd=folder,
                                     capture_output=True, check=True)
                self.assertIn("3.06 / 5.00", run.stdout)
                for label in ("Válidos", "Inválidos", "CATEGORÍA", "ESTADO", "SATISFACCIÓN",
                              "DELAYED_DELIVERY", "CLOSED", "Cierre sin puntuación", "[s / n]"):
                    self.assertIn(label, run.stdout)
                self.assertNotIn("@", run.stdout)
                result = Path(folder) / "results.csv"
                self.assertEqual(result.exists(), answer == "s")
            self.assertEqual(result.read_bytes(), download.content)

    def test_invalid_uploads(self):
        client = TestClient(app)
        for name, data, status in [("a.txt", b"a", 415), ("a.csv", b"", 400),
                                   ("a.csv", b"wrong\n", 400), ("a.csv", b"\xff", 400),
                                   ("a.csv", SAMPLE.read_bytes().splitlines()[0], 400)]:
            response = client.post("/api/incidents/analyze", files={"file": (name, data)})
            self.assertEqual(response.status_code, status)
            self.assertTrue(response.json()["detail"])

    def test_incorrect_form_never_echoes_submitted_data(self):
        client = TestClient(app)
        for data in ({}, {"file": "dummy@example.invalid"}):
            response = client.post("/api/incidents/analyze", data=data)
            self.assertEqual(response.status_code, 422)
            self.assertNotIn("@", response.text)
            self.assertIn("archivo", response.json()["detail"])

    def test_each_validation_rule(self):
        cases = [
            ("incident_id", "TRF-123", "Identificador inválido"),
            ("date", "2026-02-29", "Fecha inválida"),
            ("country", "FR", "País inválido"),
            ("customer_type", "", "Tipo de cliente inválido"),
            ("tracking_number", "1234567", "Seguimiento inválido"),
            ("carrier", "UPS", "Transportista inválido para el país"),
            ("category", "OTHER", "Categoría inválida"),
            ("description", "abcd", "Descripción demasiado corta"),
            ("status", "", "Estado inválido"),
            ("customer_email", "invalid", "Correo inválido"),
            ("satisfaction_score", "0", "Puntuación fuera de rango"),
            ("satisfaction_score", "6", "Puntuación fuera de rango"),
            ("satisfaction_score", "1.5", "Puntuación fuera de rango"),
        ]
        for field, value, reason in cases:
            with self.subTest(field=field, value=value):
                result = analyze(io.StringIO(sample_csv({field: value})))
                self.assertEqual(result["invalid"], 1)
                self.assertEqual(result["errors"], {reason: 1})
                self.assertEqual(sum(result["category"].values()), 0)

    def test_optional_score_and_duplicate(self):
        data = sample_csv({}, {"status": "CLOSED"}, {"incident_id": "TRF-000000"},
                          fields=FIELDS[:-1])
        report = analyze(io.StringIO(data))
        self.assertEqual(report["valid"], 1)
        self.assertEqual(report["errors"], {"Cierre sin puntuación": 1, "Identificador repetido": 1})
        self.assertIsNone(report["average"])

    def test_newest_successful_analysis_and_closed_scores_only(self):
        client = TestClient(app)
        url = "/api/incidents/analyze"
        client.post(url, files={"file": (SAMPLE.name, SAMPLE.read_bytes())})
        data = sample_csv({"satisfaction_score": "5", "description": "Línea, uno\ny dos"},
                          {"status": "DISCARDED", "satisfaction_score": "5"},
                          {"status": "CLOSED", "satisfaction_score": "1"})
        response = client.post(url, files={"file": ("sample.CSV", data.encode("utf-8-sig"))})
        self.assertEqual(response.json()["average"], 1)
        self.assertEqual(response.json()["scored"], 1)
        self.assertEqual(response.json()["valid"], 3)
        self.assertEqual(client.post(url, files={"file": ("bad.csv", b"")}).status_code, 400)
        self.assertEqual(client.get("/api/incidents/results/export").text, export_csv(response.json()))

    def test_multiple_issues_and_no_scores(self):
        with SAMPLE.open(encoding="utf-8") as file:
            reader = csv.DictReader(file)
            row = next(reader)
            output = io.StringIO()
            writer = csv.DictWriter(output, reader.fieldnames)
            writer.writeheader()
            writer.writerow(dict(row, status="INVALID", country="", satisfaction_score="8",
                                 description="", customer_type="", date="2026-02-30"))
        report = analyze(io.StringIO(output.getvalue()))
        self.assertEqual(report["invalid"], 1)
        self.assertGreaterEqual(len(report["errors"]), 6)
        self.assertIsNone(report["average"])
