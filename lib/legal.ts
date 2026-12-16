export const version = "2026-12-16.1";
export const subjects = [
  "Privacidade e dados pessoais",
  "Correção de evento ou resumo",
  "Revisão de avaliação",
  "Quero patrocinar um desafio",
  "Destacar minha prova na agenda",
  "Outro assunto",
] as const;
export type Ticket = {
  id: string;
  email: string;
  subject: string;
  message: string;
  whatsapp: string | null;
  received: string;
};
export const promoteSubject = "Destacar minha prova na agenda";
