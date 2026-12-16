type Size = "screen" | "section" | "inline";
export default function Loader({
  size = "screen",
  label = "Carregando MOVVA",
}: {
  size?: Size;
  label?: string;
}) {
  return (
    <span className={"movvaLoader " + size} role="status" aria-label={label}>
      <img
        src="/movva-loading.svg?v=5"
        width="100"
        height="90"
        fetchPriority="high"
        alt=""
      />
    </span>
  );
}
