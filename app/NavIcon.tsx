const marks = {
  Radar: (
    <>
      <path d="M24 13a10 10 0 1 1-9-9M19 14a5 5 0 1 1-5-5M14 14 23 5" />
      <circle cx="14" cy="14" r="2" fill="currentColor" stroke="none" />
    </>
  ),
  Eventos: (
    <>
      <path d="M6 6h18l-2 17H4L6 6ZM10 3l-.6 5M20 3l-.6 5M6 11h17" />
      <path d="m10 17 2 2 5-5" />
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
  Clube: (
    <>
      <path d="M5 6h20l-1 5a3.1 3.1 0 0 0-1 6l-1 5H2l1-5a3.1 3.1 0 0 0 1-6z" />
      <path d="m9 11 2.3 6 5-6M20 9l-.2 1M19 13.5l-.2 1M18 18l-.2 1" />
    </>
  ),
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
