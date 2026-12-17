import { publicOrigin } from "../../../lib/public-links";
import { sharedChallenge } from "../../../lib/share";
import { challengeImage } from "../../../lib/share-image";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Desafio na MOVVA";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const c = await sharedChallenge((await params).id);
  return challengeImage(c, false, publicOrigin);
}
