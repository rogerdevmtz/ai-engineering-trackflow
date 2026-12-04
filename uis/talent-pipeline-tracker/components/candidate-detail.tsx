"use client";

import { use, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CandidateForm } from "@/components/candidate-form";
import { CandidateInitials } from "@/components/candidate-initials";
import { Feedback } from "@/components/feedback";
import { useResource } from "@/hooks/use-resource";
import { api, message, webUrl } from "@/lib/api";
import { stages, statuses, type Candidate, type CandidateInput, type NoteList } from "@/types/tracker";

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sin fecha" : date.toLocaleDateString("es-ES",
    { day: "numeric", month: "short", year: "numeric" });
}

function ExternalLink({ url, label }: { url: string | null; label: string }) {
  const href = url && webUrl(url);
  return href ? <a href={href} target="_blank" rel="noreferrer">{label}<span className="sr-only"> (se abre en otra pestaña)</span></a> : <span>Sin enlace</span>;
}

export function CandidateDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const query = useSearchParams();
  const context = new URLSearchParams(query.toString());
  context.delete("created");
  const path = "/records/" + encodeURIComponent(id);
  const record = useResource<Candidate>(path);

  return <>
    <Link className="back" href={context.size ? "/?" + context : "/"}>Volver a candidaturas</Link>
    {record.error ? <Feedback text={record.error} error retry={record.retry} /> :
      !record.data ? <Feedback text="Cargando candidatura…" /> :
      <RecordDetail key={id} candidate={record.data} path={path} update={record.setData} created={query.get("created") === id} />}
  </>;
}

function RecordDetail({ candidate, path, update, created }: {
  candidate: Candidate; path: string; update: (candidate: Candidate) => void; created: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ text: created ? "Candidatura registrada." : "", error: false });

  async function patch(field: "status" | "stage", value: string) {
    setSaving(true);
    setFeedback({ text: "Guardando cambios…", error: false });
    try {
      update(await api<Candidate>(path, { method: "PATCH", body: JSON.stringify({ [field]: value }) }));
      setFeedback({ text: field === "stage" ? "Etapa actualizada." : "Estado actualizado.", error: false });
    } catch (error) {
      setFeedback({ text: message(error), error: true });
    } finally {
      setSaving(false);
    }
  }

  async function save(input: CandidateInput) {
    update(await api<Candidate>(path, { method: "PUT", body: JSON.stringify(input) }));
    setEditing(false);
    setFeedback({ text: "Datos de la candidatura actualizados.", error: false });
  }

  return <div className="record-detail">
    <div className="page-heading record-heading">
      <div className="record-identity">
        <CandidateInitials name={candidate.full_name} />
        <div className="record-summary">
          <div className="record-name"><h1>{candidate.full_name}</h1>
            <span className="badge" data-status={candidate.status}>{statuses[candidate.status] ?? "Sin estado"}</span>
          </div>
          <p className="subtitle">{candidate.position} · {stages[candidate.stage] ?? "Sin etapa"}</p>
        </div>
      </div>
      {!editing && <button className="button" disabled={saving} onClick={() => setEditing(true)}>Editar datos</button>}
    </div>
    {feedback.text && <Feedback {...feedback} />}
    <div className="detail-grid">
      <section className="panel record-panel record-tracking" aria-labelledby="seguimiento">
        <header className="record-panel-heading"><h2 id="seguimiento">Seguimiento</h2></header>
        <div className="record-panel-body">
        <fieldset className="tracking" disabled={saving || editing}>
          <label>Estado<select value={Object.hasOwn(statuses, candidate.status) ? candidate.status : ""} onChange={event => void patch("status", event.target.value)}>
            <option value="" disabled>Sin estado</option>
            {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Etapa<select value={Object.hasOwn(stages, candidate.stage) ? candidate.stage : ""} onChange={event => void patch("stage", event.target.value)}>
            <option value="" disabled>Sin etapa</option>
            {Object.entries(stages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </fieldset>
        <dl className="record-updated"><dt>Última actualización</dt><dd>{formatDate(candidate.updated_at)}</dd></dl>
        </div>
      </section>
      <section className="panel record-panel record-facts" aria-labelledby="datos">
        <header className="record-panel-heading"><h2 id="datos">Datos de la candidatura</h2></header>
        <div className="record-panel-body">
        {editing ? <CandidateForm candidate={candidate} onSave={save}
          cancel={<button type="button" className="button" onClick={() => setEditing(false)}>Cancelar</button>} /> :
          <dl className="facts">
            <div><dt>Nombre completo</dt><dd>{candidate.full_name}</dd></div>
            <div><dt>Puesto</dt><dd>{candidate.position}</dd></div>
            <div><dt>Correo electrónico</dt><dd>{candidate.email}</dd></div>
            <div><dt>Teléfono</dt><dd>{candidate.phone}</dd></div>
            <div><dt>Años de experiencia</dt><dd>{candidate.experience_years}</dd></div>
            <div><dt>Fecha de aplicación</dt><dd>{formatDate(candidate.applied_at)}</dd></div>
            <div className="record-document"><dt>LinkedIn</dt><dd><ExternalLink url={candidate.linkedin_url} label="Ver perfil" /></dd></div>
            <div className="record-document"><dt>CV</dt><dd><ExternalLink url={candidate.cv_url} label="Ver CV" /></dd></div>
          </dl>}
        </div>
      </section>
      <Notes path={path + "/notes"} />
    </div>
  </div>;
}

function Notes({ path }: { path: string }) {
  const notes = useResource<NoteList>(path);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ text: "", error: false });

  async function change(method: "POST" | "DELETE", id?: string) {
    const body = content.trim();
    if (method === "POST" && !body) return;
    if (id && !window.confirm("¿Eliminar esta nota interna?")) return;
    setBusy(true);
    setFeedback({ text: method === "POST" ? "Guardando nota…" : "Eliminando nota…", error: false });
    try {
      if (id) await api<void>(path + "/" + encodeURIComponent(id), { method });
      else {
        await api<unknown>(path, { method, body: JSON.stringify({ content: body }) });
        setContent("");
      }
      notes.retry();
      setFeedback({ text: method === "POST" ? "Nota añadida." : "Nota eliminada.", error: false });
    } catch (error) {
      setFeedback({ text: message(error), error: true });
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void change("POST");
  }

  return <section className="panel record-panel record-notes" aria-labelledby="notas">
    <header className="record-panel-heading"><h2 id="notas">Notas internas</h2>
      {notes.data && <span className="muted" role="status">{notes.data.data.length} {notes.data.data.length === 1 ? "nota" : "notas"}</span>}
    </header>
    <div className="record-panel-body">
    {notes.error ? <Feedback text={notes.error} error retry={notes.retry} /> : !notes.data ?
      <Feedback text="Cargando notas…" /> : notes.data.data.length === 0 ?
      <p className="muted" role="status">Aún no hay notas para esta candidatura.</p> :
      <ul className="note-list" aria-label="Notas guardadas">{notes.data.data.map(note => <li key={note.id}>
        <div><time dateTime={note.created_at}>{formatDate(note.created_at)}</time><p>{note.content}</p></div>
        <button className="button" disabled={busy} onClick={() => void change("DELETE", note.id)}
          aria-label={`Eliminar nota del ${formatDate(note.created_at)}: ${note.content.slice(0, 40)}`}>Eliminar</button>
      </li>)}</ul>}
    </div>
    <form className="note-form" onSubmit={submit}>
      <label>Nueva nota<textarea rows={3} value={content} disabled={busy} required
        placeholder="Escribe una observación de la llamada o entrevista" onChange={event => setContent(event.target.value)} /></label>
      <button className="button primary" disabled={busy || !content.trim()}>Añadir nota</button>
    </form>
    {feedback.text && <Feedback {...feedback} />}
  </section>;
}
