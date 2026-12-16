from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .incidents.router import router

app = FastAPI(title="TrackFlow")
app.include_router(router, prefix="/api")


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, error: RequestValidationError):
    # FastAPI's default validation response includes the submitted input.
    message = "La solicitud contiene datos inválidos."
    if request.url.path == "/api/incidents/analyze":
        message = "Adjunta el CSV como archivo en el campo file de multipart/form-data."
    return JSONResponse(status_code=422, content={"detail": message})
