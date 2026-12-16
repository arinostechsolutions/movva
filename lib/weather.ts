export const labels = {
  sol: "Céu limpo",
  lua: "Céu limpo",
  parcial: "Sol entre nuvens",
  noite: "Lua entre nuvens",
  nublado: "Nublado",
  nevoeiro: "Nevoeiro",
  garoa: "Garoa",
  chuva: "Chuva",
  pancadas: "Pancadas de chuva",
  temporal: "Trovoadas",
  granizo: "Trovoadas e granizo",
  neve: "Neve",
  indefinido: "Condição incerta",
};
export type Condition = keyof typeof labels;
export function condition(code: number, day: boolean): Condition {
  if (code === 1000) return day ? "sol" : "lua";
  if (code === 1003) return day ? "parcial" : "noite";
  if ([1006, 1009].includes(code)) return "nublado";
  if ([1030, 1135, 1147].includes(code)) return "nevoeiro";
  if ([1087, 1273, 1276, 1279, 1282].includes(code)) return "temporal";
  if ([1150, 1153, 1168, 1171].includes(code)) return "garoa";
  if ([1063, 1240, 1243, 1246].includes(code)) return "pancadas";
  if ([1180, 1183, 1186, 1189, 1192, 1195, 1198, 1201].includes(code))
    return "chuva";
  if ([1237, 1261, 1264].includes(code)) return "granizo";
  if (
    [
      1066, 1069, 1072, 1114, 1117, 1204, 1207, 1210, 1213, 1216, 1219, 1222,
      1225, 1249, 1252, 1255, 1258,
    ].includes(code)
  )
    return "neve";
  return "indefinido";
}
export type WeatherData = {
  updated: string;
  stale: boolean;
  temp: number;
  wind: number;
  humidity: number;
  icon: Condition;
  weather: string;
  window: string;
};
