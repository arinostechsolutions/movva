import "./public.css";

export default function Loading() {
  return (
    <main className="clubPage clubLoading" role="status" aria-label="Carregando">
      <img src="/movva.svg?v=5" alt="" height={22} />
    </main>
  );
}
