"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useResource } from "@/hooks/use-resource";
import { Feedback } from "@/components/feedback";
import { CandidateInitials } from "@/components/candidate-initials";
import { stages, statuses, type CandidatePage } from "@/types/tracker";

const limit = 12;

export function CandidateList() {
  const params = useSearchParams();
  const status = params.get("status") ?? "";
  const stage = params.get("stage") ?? "";
  const search = params.get("search") ?? "";
  const rawPage = Number(params.get("page") ?? 1);
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const [draft, setDraft] = useState({ source: search, value: search });
  const input = draft.source === search ? draft.value : search;

  useEffect(() => {
    if (input === search) return;
    const timeout = window.setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      if (input.trim()) next.set("search", input.trim());
      else next.delete("search");
      next.delete("page");
      window.history.replaceState(null, "", "/?" + next);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [input, search]);

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (key !== "page") next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    window.history.pushState(null, "", "/?" + next);
  }

  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status in statuses && Object.hasOwn(statuses, status)) query.set("status", status);
  if (stage in stages && Object.hasOwn(stages, stage)) query.set("stage", stage);
  if (search.trim()) query.set("search", search.trim());
  const { data, error, retry } = useResource<CandidatePage>("/records?" + query);
  const context = params.size ? "?" + params.toString() : "";
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / limit));

  return <div className="candidate-list">
    <div className="page-heading list-heading">
      <div><p className="eyebrow">Selección · Sede Zaragoza</p>
        <div className="list-title"><h1>Candidaturas</h1>
          <p className="subtitle">Proceso de selección de Asistente de Dirección</p></div></div>
      <Link href={"/candidates/new" + context} className="button primary"><span aria-hidden="true">＋</span> Nueva candidatura</Link>
    </div>
      <div className="panel filters">
        <label className="search-control"><span className="sr-only">Buscar candidatura</span>
          <span className="search-icon" aria-hidden="true" />
          <input type="search" placeholder="Buscar por nombre o correo electrónico" value={input}
          onChange={event => setDraft({ source: search, value: event.target.value })} /></label>
        <label>Estado<select value={status} onChange={event => update("status", event.target.value)}>
          <option value="">Todos</option>
          {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Etapa<select value={stage} onChange={event => update("stage", event.target.value)}>
          <option value="">Todas</option>
          {Object.entries(stages).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
      </div>
    <section className="panel results" aria-label="Listado de candidaturas">
      {error ? <Feedback text={error} error retry={retry} /> : !data ?
        <Feedback text="Cargando candidaturas…" /> : <>
          <div className="result-bar">
            <p role="status"><strong>{data.total} {data.total === 1 ? "candidatura" : "candidaturas"}</strong>
              {data.data.length > 0 && <span> · Mostrando {(page - 1) * limit + 1}–{(page - 1) * limit + data.data.length}</span>}</p>
          </div>
          {data.data.length === 0 ? <Feedback text="No hay candidaturas para esta búsqueda." /> :
            <table role="table"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Candidatura</th><th role="columnheader" scope="col">Puesto</th>
              <th role="columnheader" scope="col">Estado</th><th role="columnheader" scope="col">Etapa</th><th role="columnheader" className="record-action" scope="col"><span className="sr-only">Ficha</span></th></tr></thead>
              <tbody role="rowgroup">{data.data.map(candidate => {
                const href = `/candidates/${encodeURIComponent(candidate.id)}${context}`;
                return <tr role="row" key={candidate.id}>
                <td role="cell"><div className="candidate-name">
                  <CandidateInitials name={candidate.full_name} />
                  <Link className="candidate-link" href={href}>{candidate.full_name}</Link>
                </div></td>
                <td role="cell" className="record-position">{candidate.position}</td>
                <td role="cell"><span className="badge" data-status={candidate.status}>{statuses[candidate.status] ?? "Sin estado"}</span></td>
                <td role="cell" className="record-stage">{stages[candidate.stage] ?? "Sin etapa"}</td>
                <td role="cell" className="record-action"><Link href={href} tabIndex={-1}
                  aria-label={`Ver ficha de ${candidate.full_name}`}>Ver ficha</Link></td>
              </tr>;
              })}</tbody>
            </table>}
          {(page > 1 || data.total > limit) && <nav className="pagination" aria-label="Páginas de candidaturas">
            <button className="button" disabled={page === 1} onClick={() => update("page", String(page - 1))}>Anterior</button>
            <span>Página {page} de {pages}</span>
            <button className="button" disabled={page * limit >= data.total} onClick={() => update("page", String(page + 1))}>Siguiente</button>
          </nav>}
        </>}
    </section>
  </div>;
}
