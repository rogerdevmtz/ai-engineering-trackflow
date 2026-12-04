"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { message, webUrl, api } from "@/lib/api";
import { Feedback } from "@/components/feedback";
import type { Candidate, CandidateInput } from "@/types/tracker";

export function CandidateForm({ candidate, onSave, cancel }: {
  candidate?: Candidate; onSave: (input: CandidateInput) => Promise<void>; cancel: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const personalId = useId();
  const documentsId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "").trim();
    const input = {
      full_name: read("full_name"), email: read("email"), phone: read("phone"), position: read("position"),
      experience_years: Number(read("experience_years")), linkedin_url: read("linkedin_url") || null,
      cv_url: read("cv_url") || null,
    };
    if (!input.full_name || !input.email || !input.phone || !input.position || !read("experience_years")
      || !Number.isFinite(input.experience_years) || input.experience_years < 0) {
      setError("Completa los campos obligatorios con valores válidos.");
      return;
    }
    if ([input.linkedin_url, input.cv_url].some(value => value && !webUrl(value))) {
      setError("Los enlaces deben comenzar por http:// o https://.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave(input);
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
    }
  }

  return <form className="form candidate-form" onSubmit={submit}>
    <header className="form-section-heading">
      <h2 id={personalId}>Datos personales y puesto</h2>
      <p className="muted">Los campos con <span className="required-mark">*</span> son obligatorios.</p>
    </header>
    <fieldset disabled={busy} className="fields" aria-labelledby={personalId}>
      <label className="full-field"><span>Nombre completo <span className="required-mark" aria-hidden="true">*</span></span>
        <input name="full_name" autoComplete="name" required placeholder="Ej. Laura Martínez Sánchez" defaultValue={candidate?.full_name} /></label>
      <label><span>Correo electrónico <span className="required-mark" aria-hidden="true">*</span></span>
        <input name="email" type="email" autoComplete="email" required placeholder="nombre@ejemplo.com" defaultValue={candidate?.email} /></label>
      <label><span>Teléfono <span className="required-mark" aria-hidden="true">*</span></span>
        <input name="phone" type="tel" autoComplete="tel" required placeholder="+34 600 000 000" defaultValue={candidate?.phone} /></label>
      <label><span>Puesto <span className="required-mark" aria-hidden="true">*</span></span>
        <input name="position" required defaultValue={candidate?.position ?? "Asistente de Dirección"} /></label>
      <label><span>Años de experiencia <span className="required-mark" aria-hidden="true">*</span></span>
        <input name="experience_years" type="number" step="any" min="0" required placeholder="Ej. 5" defaultValue={candidate?.experience_years} /></label>
    </fieldset>
    <header className="form-section-heading"><h2 id={documentsId}>Documentación y enlaces</h2></header>
    <fieldset disabled={busy} className="fields" aria-labelledby={documentsId}>
      <label>LinkedIn<input name="linkedin_url" type="url" placeholder="https://linkedin.com/in/perfil" defaultValue={candidate?.linkedin_url ?? ""} /></label>
      <label>Enlace al CV<input name="cv_url" type="url" placeholder="https://ejemplo.com/cv.pdf" defaultValue={candidate?.cv_url ?? ""} /></label>
    </fieldset>
    {error && <Feedback text={error} error />}
    <div className="actions"><button className="button primary" disabled={busy}>{busy ? "Guardando…" : "Guardar candidatura"}</button>{cancel}</div>
    {busy && <p className="sr-only" role="status">Guardando candidatura…</p>}
  </form>;
}

export function NewCandidate() {
  const router = useRouter();
  const context = useSearchParams().toString();
  const [created, setCreated] = useState(false);
  return <div className="new-candidate">
    <Link className="back" href={context ? "/?" + context : "/"}>Volver a candidaturas</Link>
    <div className="page-heading record-heading">
      <div><p className="eyebrow">People &amp; Talent · Sede Zaragoza</p><h1>Nueva candidatura</h1>
        <p className="subtitle">Registrar perfil para Asistente de Dirección</p></div>
    </div>
    <section className="panel new-candidate-panel" aria-label="Registro de candidatura">
      {created ? <Feedback text="Candidatura registrada. Abriendo detalle…" /> :
        <CandidateForm cancel={<Link className="button" href={context ? "/?" + context : "/"}>Cancelar</Link>}
          onSave={async input => {
            const record = await api<Candidate>("/records", { method: "POST", body: JSON.stringify(input) });
            const next = new URLSearchParams(context);
            next.set("created", record.id);
            setCreated(true);
            router.replace(`/candidates/${encodeURIComponent(record.id)}?${next}`);
          }} />}
    </section>
  </div>;
}
