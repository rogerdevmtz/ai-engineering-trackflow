from collections import OrderedDict
from io import TextIOWrapper
from secrets import token_urlsafe
from threading import Lock
from time import monotonic

from fastapi import APIRouter, Cookie, Header, HTTPException, Response, UploadFile

from .service import InputError, analyze, export_csv

router = APIRouter(prefix="/incidents", tags=["incidents"])
# Local single-process API. Store aggregates only, with bounded memory.
reports = OrderedDict()
lock = Lock()
TTL = 1800


@router.post("/analyze")
def upload(file: UploadFile, response: Response):
    if not (file.filename or "").lower().endswith(".csv"):
        raise HTTPException(415, "Selecciona un archivo con extensión .csv.")
    try:
        with TextIOWrapper(file.file, encoding="utf-8-sig", newline="") as source:
            report = analyze(source)
    except InputError as error:
        raise HTTPException(400, str(error)) from None

    token = token_urlsafe()
    with lock:
        now = monotonic()
        while reports and (len(reports) >= 128 or next(iter(reports.values()))[0] <= now):
            reports.popitem(last=False)
        version = token_urlsafe(16)
        reports[token] = (now + TTL, export_csv(report), version)
    response.set_cookie("incident_report", token, max_age=TTL, httponly=True,
                        samesite="strict", path="/api/incidents")
    response.headers["Cache-Control"] = "no-store"
    response.headers["ETag"] = f'"{version}"'
    return report


@router.get("/results/export")
def download(incident_report: str | None = Cookie(None), if_match: str | None = Header(None)):
    with lock:
        saved = reports.get(incident_report)
    if not saved or saved[0] <= monotonic():
        raise HTTPException(404, "No hay un análisis disponible. Vuelve a cargar el CSV.")
    if if_match and if_match != f'"{saved[2]}"':
        raise HTTPException(412, "Hay un análisis más reciente. Vuelve a cargar este CSV.")
    return Response(saved[1], media_type="text/csv", headers={
        "Content-Disposition": 'attachment; filename="results.csv"',
        "Cache-Control": "no-store",
    })
