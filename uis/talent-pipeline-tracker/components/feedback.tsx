export function Feedback({ text, error = false, retry }: {
  text: string; error?: boolean; retry?: () => void;
}) {
  return <div className={error ? "feedback error" : "feedback"}>
    <p role={error ? "alert" : "status"}>{text}</p>
    {retry && <button className="button" onClick={retry}>Reintentar</button>}
  </div>;
}
