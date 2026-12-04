import { Suspense } from "react";
import { CandidateDetail } from "@/components/candidate-detail";
import { Feedback } from "@/components/feedback";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<Feedback text="Cargando candidatura…" />}><CandidateDetail params={params} /></Suspense>;
}
