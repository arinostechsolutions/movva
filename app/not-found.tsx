import "./equipes/public.css";

export default function NotFound() {
  return (
    <main className="clubPage">
      <a className="clubBrand" href="/">
        <img src="/movva.svg?v=5" alt="MOVVA" height={22} />
      </a>
      <section className="clubMissing">
        <h1>Este link não está mais disponível</h1>
        <p>A página pode ter saído do ar ou voltado a ser privada.</p>
        <a className="clubJoin" href="/m">
          Abrir a MOVVA
        </a>
      </section>
    </main>
  );
}
