const marks = {
  Início: (
    <>
      <path d="M24 13a10 10 0 1 1-9-9M19 14a5 5 0 1 1-5-5" />
      <path className="radarNeedle" d="M14 14 23 5" />
      <circle cx="14" cy="14" r="2" fill="currentColor" stroke="none" />
    </>
  ),
  Eventos: (
    <>
      <path d="M6 6h18l-2 17H4L6 6ZM10 3l-.6 5M20 3l-.6 5M6 11h17" />
      <path className="calendarTick" pathLength="1" d="m10 17 2 2 5-5" />
    </>
  ),
  Desafios: (
    <>
      <path d="M4 25 9 4m0 1c6-4 9 5 16 1l-3 11c-7 4-10-5-16-1" />
      <path
        fill="currentColor"
        stroke="none"
        d="m13 7 4 2-1 4-4-2zm3 6 4 1-1 3-4-1zm-4-2-1 3-4-1 1-3z"
      />
    </>
  ),
  Perfil: <><circle cx="14" cy="9" r="5"/><path d="M4 24c0-10 20-10 20 0"/></>,
  Comunidade: <><circle cx="11" cy="9" r="4.5"/><path d="M2 23c0-10 18-10 18 0M19 5a4 4 0 0 1 0 8m2 3q5 1 5 7"/></>,
};
export default function NavIcon({ name }: { name: keyof typeof marks }) {
  return (
    <span className="navMark" aria-hidden="true">
      <svg
        viewBox="0 0 28 28"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {marks[name]}
      </svg>
    </span>
  );
}
