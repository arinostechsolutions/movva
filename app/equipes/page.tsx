import type { Metadata, Viewport } from "next";
import { cache } from "react";
import { z } from "zod";
import { teams } from "../../lib/teams";
import { publicOrigin, teamUrl } from "../../lib/public-links";
import Manage from "./Manage";
import Public, { Missing, type Community, type Meeting } from "./Public";

// Sem cache: tornar a comunidade privada precisa valer na próxima visita.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#f6f6f7", viewportFit: "cover" };
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const load = cache(async (id: string): Promise<Community | null> => {
  if (!z.uuid().safeParse(id).success) return null;
  // A busca é feita sem conta: mostra só o que é público.
  const now = await teams("teamDetail", { id, offset: 0 }).catch((e: Error) => {
    if (e.message === "Equipe indisponível.") return null;
    throw e;
  });
  if (!now) return null;
  const next = await teams("teamDetail", { id, offset: 1 });
  const meetings = [...now.runs, ...next.runs]
    .filter((r: Meeting) => r.upcoming && !r.cancelled)
    .slice(0, 3);
  return { ...now, meetings } as Community;
});
const wanted = async (props: Props) => {
  const { id, gestao } = await props.searchParams;
  return typeof id === "string" && id && !gestao ? id : null;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const id = await wanted(props);
  if (!id) return { title: "Comunidades · MOVVA" };
  const t = await load(id);
  if (!t) return { title: "Comunidade não encontrada · MOVVA", robots: { index: false } };
  const title = t.name + " · MOVVA";
  const description = `${t.kind} em ${t.city}. Entre na comunidade e venha caminhar ou correr com a gente.`;
  const image = t.cover || t.photo || "/512.png";
  return {
    metadataBase: new URL(publicOrigin),
    title,
    description,
    alternates: { canonical: teamUrl(t.id) },
    robots: t.access === "private" ? { index: false } : undefined,
    openGraph: { url: teamUrl(t.id), title, description, type: "website", locale: "pt_BR", images: [image] },
    twitter: { card: t.cover ? "summary_large_image" : "summary", title, description, images: [image] },
  };
}

export default async function TeamsPage(props: Props) {
  const id = await wanted(props);
  if (!id) return <Manage />;
  const t = await load(id);
  return t ? <Public t={t} /> : <Missing />;
}
