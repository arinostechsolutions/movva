export const launch = "2026-12-18";
export const finish = "2027-03-17";
export function phase(day: string) {
  const n = 1 + (Date.parse(day) - Date.parse(launch)) / 86400000;
  if (n < 1 || n > 91) return null;
  const stage = n <= 30 ? 0 : n <= 60 ? 1 : 2;
  return {
    n,
    stage,
    target: [200, 500, 1000][stage],
    title: ["Araruama", "Rotina", "Renovação"][stage],
    active: stage ? 150 : 60,
    ambassadors: stage ? 10 : 6,
    partners: stage ? 10 : 5,
    redemptions: stage ? 60 : 20,
  };
}
export const milestones = [50, 100, 200, 350, 500, 750, 1000];
export function milestone(total: number) {
  return milestones.find((m) => m > total) ?? 1000;
}
