// Image for a shared challenge: 1200x630 link preview or 1080x1920 for Stories.
import { ImageResponse } from "next/og";
import type { SharedChallenge } from "./share";

const lime = "#e3ff00",
  ink = "#f4f4f4",
  paper = "#070707";

export function challengeImage(
  c: SharedChallenge | null,
  story: boolean,
  origin: string,
) {
  const width = story ? 1080 : 1200,
    height = story ? 1920 : 630;
  const title = c?.title ?? "Desafios MOVVA";
  return new ImageResponse(
    <div
      style={{
        width,
        height,
        display: "flex",
        flexDirection: "column",
        // Without a banner the Stories art (sunset) fills the bottom, so text stays on top.
        justifyContent: story && !c?.banner ? "flex-start" : "space-between",
        gap: story && !c?.banner ? 220 : 0,
        background: paper,
        color: ink,
        padding: story ? 90 : 64,
        fontFamily: "sans-serif",
        position: "relative",
      }}
    >
      {story && !c?.banner && (
        <img
          src={origin + "/story.png"}
          width={width}
          height={height}
          style={{ position: "absolute", top: 0, left: 0 }}
        />
      )}
      {c?.banner && (
        <img
          src={c.banner}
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
        <img
          src={origin + "/192.png?v=5"}
          width={story ? 96 : 72}
          height={story ? 96 : 72}
        />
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
}
