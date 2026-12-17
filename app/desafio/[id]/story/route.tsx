// 1080x1920 image of a challenge, shared to Instagram/WhatsApp Stories from the app.
import { publicOrigin } from "../../../../lib/public-links";
import { sharedChallenge } from "../../../../lib/share";
import { challengeImage } from "../../../../lib/share-image";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const c = await sharedChallenge((await params).id);
  if (!c) return new Response("Desafio não encontrado", { status: 404 });
  const image = challengeImage(c, true, publicOrigin);
  image.headers.set("Cache-Control", "public, max-age=300");
  return image;
}
