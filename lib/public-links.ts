// Public links stay on the official domain, even in PWAs installed from older hosts.
// API requests and authentication keep using the current origin.
export const publicOrigin = "https://movvaaplicativo.com.br";

export const challengeUrl = (id: string) =>
  publicOrigin + "/desafio/" + encodeURIComponent(id);

export const ambassadorUrl = (code: string) =>
  publicOrigin + "/embaixadores?perfil=" + encodeURIComponent(code);

export const teamUrl = (id: string) =>
  publicOrigin + "/equipes?id=" + encodeURIComponent(id);
