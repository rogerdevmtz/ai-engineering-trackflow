# Talent Pipeline Tracker

Aplicación de People & Talent de TrackFlow para el proceso de Asistente de Dirección en Zaragoza. Consume el entorno de demostración compartido de 4Geeks.

## Arranque local

Desde esta carpeta, ejecuta `npm ci`, copia `.env.example` a `.env.local` y ejecuta `npm run dev`. Abre http://localhost:5175.

`NEXT_PUBLIC_API_URL` es la URL base pública del servicio, sin incluir `/records`. Usa un entorno de prueba para registrar candidaturas y modificar notas.

## Comprobaciones

`npm run lint`, `npx tsc --noEmit` y `npm run build`.

## Fuentes

- [Briefing de TrackFlow](https://github.com/4GeeksAcademy/ai-engineering-syllabus/blob/main/content/contexts/03-frontend-development/trackflow-BRIEFING.es.md)
- [Documentación del servicio](https://playground.4geeks.com/tracker/api/v1/docs)
