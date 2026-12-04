import { Suspense } from "react";
import { CandidateList } from "@/components/candidate-list";
import { Feedback } from "@/components/feedback";

export default function Page() {
  return <Suspense fallback={<Feedback text="Cargando candidaturas…" />}><CandidateList /></Suspense>;
}
