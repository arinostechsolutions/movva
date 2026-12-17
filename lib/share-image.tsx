// Image for a shared challenge: 1200x630 link preview or 1080x1920 for Stories.
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { SharedChallenge } from "./share";

const lime = "#e3ff00",
  ink = "#f4f4f4",
  paper = "#070707";

// Loaded here: an image that fails is left out instead of breaking the whole preview.
async function load(url?: string) {
  if (!url) return;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
    const type = r.headers.get("content-type") ?? "";
    if (!r.ok || !/^image\/(png|jpeg)/.test(type)) return;
    const data = Buffer.from(await r.arrayBuffer()).toString("base64");
    return "data:" + type + ";base64," + data;
  } catch {
    return;
  }
}

export async function challengeImage(
  c: SharedChallenge | null,
  story: boolean,
  origin: string,
) {
  const width = story ? 1080 : 1200,
    height = story ? 1920 : 630;
  const title = c?.title ?? "Desafios MOVVA";
  // The image renderer reads JPEG and PNG, not the WebP/AVIF that f_auto may return.
  const [banner, brand] = await Promise.all([
    load(c?.banner?.replace("f_auto", "f_jpg")),
    load(origin + "/192.png?v=5"),
  ]);
  const sunset =
    story && !banner ? await load(origin + "/story.png") : undefined;
  const art = new ImageResponse(
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        // Without a banner the Stories art (sunset) fills the bottom, so text stays on top.
        justifyContent: story && !banner ? "flex-start" : "space-between",
        gap: story && !banner ? 220 : 0,
        background: paper,
        color: ink,
        padding: story ? 90 : 64,
        fontFamily: "sans-serif",
        position: "relative",
      }}
    >
      {sunset && (
        <img
          src={sunset}
          width={width}
          height={height}
          style={{ position: "absolute", top: 0, left: 0 }}
        />
      )}
      {banner && (
        <img
          src={banner}
          width={width}
          height={story ? 1100 : height}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            objectFit: "cover",
            opacity: story ? 0.9 : 0.35,
          }}
        />
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {brand && (
          <img src={brand} width={story ? 96 : 72} height={story ? 96 : 72} />
        )}
        <div
          style={{ fontSize: story ? 56 : 44, fontWeight: 800, color: lime }}
        >
          MOVVA
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: story ? 28 : 18,
          background: story ? paper : "transparent",
          padding: story ? 48 : 0,
          borderRadius: 40,
        }}
      >
        <div
          style={{ fontSize: story ? 40 : 30, color: lime, fontWeight: 700 }}
        >
          {c?.sponsor ? "Desafio " + c.sponsor : "Desafio grátis"}
        </div>
        <div
          style={{
            fontSize: story ? 92 : 68,
            fontWeight: 800,
            lineHeight: 1.05,
          }}
        >
          {title}
        </div>
        {(c?.benefit || c?.text) && (
          <div
            style={{
              fontSize: story ? 44 : 32,
              lineHeight: 1.3,
              color: "#cfcfcf",
            }}
          >
            {c?.benefit ? "Benefício: " + c.benefit : c?.text}
          </div>
        )}
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            marginTop: 12,
            background: lime,
            color: paper,
            fontSize: story ? 40 : 30,
            fontWeight: 800,
            padding: story ? "24px 44px" : "16px 32px",
            borderRadius: 999,
          }}
        >
          Participe grátis
        </div>
      </div>
    </div>,
    { width, height },
  );
  // JPEG: with a photo banner the PNG passes 1 MB and WhatsApp drops the preview.
  const jpeg = await sharp(Buffer.from(await art.arrayBuffer()))
    .jpeg({ quality: 82 })
    .toBuffer();
  return new Response(new Uint8Array(jpeg), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=300",
    },
  });
}
