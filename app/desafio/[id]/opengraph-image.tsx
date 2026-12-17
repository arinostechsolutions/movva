import { appUrl, sharedChallenge } from "../../../lib/share";
import { challengeImage } from "../../../lib/share-image";

export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";
export const alt = "Desafio na MOVVA";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return challengeImage(
    await sharedChallenge((await params).id),
    false,
    appUrl(),
  );
}
