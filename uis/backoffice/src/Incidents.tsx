import { useRef, useState } from 'react'
import BackofficeLayout from './components/BackofficeLayout'
import Icon from './components/Icon'
import './incidents.css'

type Counts = Record<string, number>
type Report = {
  total: number
  valid: number
  invalid: number
  scored: number
  average: number | null
  category: Counts
  status: Counts
  country: Counts
  errors: Counts
  scores: Counts
}
const labels: Record<string, string> = {
  LOST_PARCEL: 'Paquete perdido', DELAYED_DELIVERY: 'Retraso en la entrega',
  WRONG_ADDRESS: 'Dirección incorrecta', RETURN_REQUEST: 'Solicitud de devolución',
  DAMAGE: 'Producto dañado', OPEN: 'Abiertas', CLOSED: 'Cerradas', DISCARDED: 'Descartadas',
  ES: 'España', US: 'Estados Unidos',
}

function Breakdown({ title, counts, total }: { title: string; counts: Counts; total: number }) {
  return <section className="inc-panel">
    <h2>{title}</h2>
    {Object.entries(counts).map(([key, count]) => {
      const percent = total ? count * 100 / total : 0
      return <div className="inc-line" key={key}>
        <span>{labels[key] ?? key}</span><b>{count}</b><small>{percent.toFixed(1)} %</small>
        <div aria-hidden="true"><div style={{ width: percent + '%' }} /></div>
      </div>
    })}
  </section>
}

function Summary({ data }: { data: Report }) {
  return <>
    <dl className="inc-panel inc-metrics">
      <div><dt>Registros</dt><dd>{data.total}</dd></div>
      <div><dt>Válidos</dt><dd>{data.valid}</dd></div>
      <div><dt>Inválidos</dt><dd>{data.invalid}</dd></div>
      <div><dt>Satisfacción</dt><dd>{data.average?.toFixed(2) ?? '—'} <small>/ 5</small></dd></div>
    </dl>
    <div className="inc-grid">
      <Breakdown title="Categorías" counts={data.category} total={data.valid} />
      <div className="inc-stack">
        <Breakdown title="Estados" counts={data.status} total={data.valid} />
        <Breakdown title="Países" counts={data.country} total={data.valid} />
      </div>
      <div className="inc-stack">
        <section className="inc-panel">
          <h2>Valoraciones</h2>
          <p>{data.scored} cierres con puntuación</p>
          <div className="inc-scores">{Object.entries(data.scores).map(([key, count]) =>
            <div key={key}><b>{count}</b><div style={{height: 48 * count / Math.max(1, ...Object.values(data.scores))}} /><span>{key} ★</span></div>
          )}</div>
        </section>
        <section className="inc-panel">
          <h2>Registros excluidos · {data.invalid}</h2>
          <p>{data.invalid ? 'Una fila puede tener varios errores.' : 'Todas las filas son válidas.'}</p>
          {Object.entries(data.errors).map(([reason, count]) =>
            <div className="inc-reason" key={reason}><span>{reason}</span><b>{count}</b></div>)}
        </section>
      </div>
    </div>
  </>
}

async function request(path: string, options: RequestInit) {
  const response = await fetch('/api/incidents/' + path, options).catch(() => null)
  if (!response?.ok) {
    const error = await response?.json().catch(() => null)
    throw new Error(typeof error?.detail === 'string' ? error.detail : 'No se pudo completar la operación. Comprueba la API local.')
  }
  return response
}

export default function Incidents() {
  const selector = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<{ report: Report; tag: string; name: string }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function analyze(file: File) {
    if (busy) return
    setResult(undefined)
    setError('')
    if (!file.name.toLowerCase().endsWith('.csv') || !file.size) {
      setError('Selecciona un archivo CSV que no esté vacío.')
      return
    }
    const body = new FormData()
    body.append('file', file)
    setBusy(true)
    try {
      const response = await request('analyze', { method: 'POST', body })
      setResult({ report: await response.json(), tag: response.headers.get('etag') ?? '', name: file.name.includes('@') ? 'Archivo CSV' : file.name })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo analizar el archivo.')
    } finally {
      setBusy(false)
    }
  }

  async function download() {
    if (!result) return
    setError('')
    try {
      const response = await request('results/export', { headers: { 'If-Match': result.tag } })
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = 'results.csv'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo descargar el resumen.')
    }
  }

  return <BackofficeLayout incidents heading={<>
    <div className="office-intro"><h1>Análisis de <span>incidencias.</span></h1></div>
    <div className="demo-notice"><span aria-hidden="true">i</span><p><strong>Entorno local.</strong> Usa datos de prueba. Solo se exportan métricas agregadas.</p></div>
  </>} toolbar={result && <button className="office-button" onClick={download}>Descargar CSV ↓</button>}>
    <div className="inc-stack">
      <input type="file" hidden ref={selector} accept=".csv" aria-label="Archivo de incidencias"
        onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void analyze(file)
        }} />
      <section className={'inc-panel inc-upload' + (result ? '' : ' inc-empty')}
        onDragOver={event => event.preventDefault()} onDrop={event => {
          event.preventDefault()
          const file = event.dataTransfer.files[0]
          if (file) void analyze(file)
        }}>
        <Icon name="review" />
        <div role="status">
          <h2>{busy ? 'Analizando…' : result?.name ?? 'Arrastra tu archivo CSV aquí'}</h2>
          <p>{result ? 'Análisis completado. Los desgloses incluyen solo registros válidos.' : 'Formato TrackFlow · UTF-8 · Separado por comas'}</p>
        </div>
        <button className={result ? 'inc-change' : 'office-button'} disabled={busy} onClick={() => selector.current?.click()}>
          {result ? 'Cambiar archivo' : 'Seleccionar CSV'}
        </button>
      </section>
      {error && <p role="alert" className="inc-error">{error}</p>}
      {result && <Summary data={result.report} />}
    </div>
  </BackofficeLayout>
}
