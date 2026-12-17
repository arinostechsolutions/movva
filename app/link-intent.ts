// Remembers, in this tab, the shared link the visitor came from: "join" finishes the
// sign-up after the tap on /desafio/[id]; "via" credits the link in the sponsor's numbers.
import type { Channel } from "../lib/channels";
type Intent = { id: string; via: Channel; join?: boolean };
const key = "movvaLink";
function read(): Intent | null {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
export function saveLink(intent: Intent) {
  try {
    sessionStorage.setItem(key, JSON.stringify(intent));
  } catch {
    /* Sem armazenamento, o link ainda abre o desafio. */
  }
}
export const linkVia = (id: string) => {
  const i = read();
  return i?.id === id ? i.via : undefined;
};
// True once, right after "Participar" on the link page.
export function takeJoin(id: string) {
  const i = read();
  if (i?.id !== id || !i.join) return false;
  saveLink({ id: i.id, via: i.via });
  return true;
}
