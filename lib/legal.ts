export const version = "2026-12-15.6";
export const subjects = [
  "Privacidade e dados pessoais",
  "Correção de evento ou resumo",
  "Revisão de avaliação",
  "Quero patrocinar um desafio",
  "Outro assunto",
] as const;
export type Ticket = {
  id: string;
  email: string;
  subject: string;
  message: string;
  received: string;
};
