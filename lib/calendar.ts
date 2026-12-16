export const months = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];
export const pad = (n: number) => String(n).padStart(2, "0");
export function monthLabel(value: string) {
  return months[+value.slice(5, 7) - 1] + " de " + value.slice(0, 4);
}
export function shiftMonth(value: string, delta: number) {
  const d = new Date(value.slice(0, 7) + "-01T12:00Z");
  d.setUTCMonth(d.getUTCMonth() + delta);
  return d.toISOString().slice(0, 7);
}
export const localDate = (iso: string) =>
  iso.slice(0, 10).split("-").reverse().join("/");
export function parseDate(text: string) {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return "";
  const iso = text.split("/").reverse().join("-"),
    date = new Date(iso + "T12:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === iso
    ? iso
    : "";
}
export function mask(value: string, clock = false) {
  const digits = value.replace(/\D/g, "").slice(0, clock ? 4 : 8);
  return (
    digits.slice(0, 2) +
    (digits.length > 2 ? (clock ? ":" : "/") + digits.slice(2, 4) : "") +
    (digits.length > 4 ? "/" + digits.slice(4) : "")
  );
}
