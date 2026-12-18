export const communityKinds = [
  "Equipe de corrida",
  "Grupo de caminhada",
  "Extensão universitária",
  "Projeto social",
  "Assessoria esportiva",
  "Comunidade esportiva",
] as const;
export type ImpactReport = {
  from: string;
  until: string;
  attendees: number;
  returning: number;
  visits: number;
  meetings: number;
  sessions: {
    date: string;
    activity: string;
    place: string;
    visits: number;
    outcome: string | null;
  }[];
};
