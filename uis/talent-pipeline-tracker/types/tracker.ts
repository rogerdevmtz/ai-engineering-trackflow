export const statuses = {
  received: "Recibida", in_progress: "En proceso", selected: "Seleccionada", discarded: "Descartada",
} as const;

export const stages = {
  pending: "Pendiente de revisión", review: "En revisión", personal_interview: "Entrevista personal",
  technical_interview: "Entrevista técnica", offer_presented: "Oferta presentada",
} as const;

export type CandidateInput = {
  full_name: string;
  email: string;
  phone: string;
  position: string;
  experience_years: number;
  linkedin_url: string | null;
  cv_url: string | null;
};

export type Candidate = CandidateInput & {
  id: string;
  status: keyof typeof statuses;
  stage: keyof typeof stages;
  applied_at: string;
  updated_at: string;
  notes_count: number;
};

export type CandidatePage = { data: Candidate[]; total: number; page: number; limit: number };
export type Note = { id: string; record_id: string; content: string; created_at: string };
export type NoteList = { data: Note[]; meta: unknown };
