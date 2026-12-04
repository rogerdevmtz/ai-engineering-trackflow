import { Suspense } from "react";
import { NewCandidate } from "@/components/candidate-form";
import { Feedback } from "@/components/feedback";

export default function Page() {
  return <Suspense fallback={<Feedback text="Cargando formulario…" />}><NewCandidate /></Suspense>;
}
