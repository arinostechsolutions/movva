// Where a shared challenge link was opened from (?via=...). Anything unknown counts as "outro".
export const channels = {
  app: "Compartilhar no app",
  story: "Stories e Status",
  parceiro: "Link do parceiro",
  outro: "Outros",
} as const;
export type Channel = keyof typeof channels;
export const channel = (v: unknown): Channel =>
  typeof v === "string" && Object.hasOwn(channels, v)
    ? (v as Channel)
    : "outro";
