export function CandidateInitials({ name }: { name: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("");
  return <span className="initials" aria-hidden="true">{initials}</span>;
}
