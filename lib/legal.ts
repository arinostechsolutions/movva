export const version = "2026-12-25.2";
// Versões do app já instaladas ainda enviam o aceite anterior.
export const acceptedVersions: unknown[] = [version, "2026-12-25.1", "2026-12-20.1"];
export const subjects = [
  "Privacidade e dados pessoais",
  "Correção de evento ou resumo",
  "Revisão de avaliação",
  "Quero patrocinar um desafio",
  "Destacar minha prova na agenda",
  "Outro assunto",
] as const;
export type Ticket = {
  sponsor?:string|null;
  id: string;
  email: string;
  subject: string;
  message: string;
  whatsapp: string | null;
  details: import("./pricing").SponsorDetails | null;
  quote: import("./pricing").Quote | null;
  received: string;
  report_post?: string | null;
};
export const promoteSubject = "Destacar minha prova na agenda";
