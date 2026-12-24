import { v2 as cloud } from "cloudinary";
import { randomUUID, createHash } from "node:crypto";
import { check } from "./shared";
function client() {
  cloud.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloud;
}
export function sign(owner: string, logo: boolean) {
  check(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
    "Envio de imagens ainda não configurado.",
  );
  const api = client();
  const params = {
    timestamp: Math.floor(Date.now() / 1000),
    public_id: "movva/" + owner + "/" + randomUUID(),
    overwrite: false,
    type: logo ? "upload" : "authenticated",
    allowed_formats: "jpg,jpeg,png,webp",
  };
  return {
    url:
      "https://api.cloudinary.com/v1_1/" +
      api.config().cloud_name +
      "/image/upload",
    fields: {
      ...params,
      api_key: api.config().api_key,
      signature: api.utils.api_sign_request(
        params,
        process.env.CLOUDINARY_API_SECRET!,
      ),
    },
  };
}
export function preview(id: string) {
  return client().url(id, {
    type: "authenticated",
    sign_url: true,
    width: 1024,
    height: 1600,
    crop: "limit",
    quality: "auto",
    fetch_format: "jpg",
  });
}
export function logoUrl(id: string, banner = false) {
  return client().url(id, {
    width: banner ? 1200 : 180,
    height: banner ? 460 : 120,
    crop: "limit",
    quality: "auto",
    fetch_format: "auto",
  });
}
export async function bytes(url: string) {
  const r = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  check(
    r.ok && Number(r.headers.get("content-length")) <= 8388608,
    "Não foi possível carregar o print.",
  );
  const data = Buffer.from(await r.arrayBuffer());
  check(data.length > 0 && data.length <= 8388608, "Arquivo inválido.");
  return data;
}
export async function verify(id: string, owner: string, logo = false) {
  check(
    id.startsWith("movva/" + owner + "/") &&
      /^[a-f0-9-]{36}$/.test(id.split("/")[2]) &&
      id.split("/").length === 3,
    "Imagem inválida.",
  );
  const info = await client().api.resource(id, {
    type: logo ? "upload" : "authenticated",
  });
  check(
    info.bytes <= 8388608 &&
      ["jpg", "jpeg", "png", "webp"].includes(info.format) &&
      info.width * info.height < 40000000,
    "Imagem muito grande ou formato inválido.",
  );
  if (logo) return id;
  const raw = await bytes(
    client().url(id, { type: "authenticated", sign_url: true }),
  );
  return createHash("sha256").update(raw).digest("hex");
}
export function story(name: string, km: number, logo?: string) {
  function line(text: string, size: number, y: number, color = "ffffff") {
    return [
      {
        overlay: {
          font_family: "Arial",
          font_size: size,
          font_weight: "bold",
          text,
        },
        color: "rgb:" + color,
      },
      { crop: "limit", width: 940 },
      { flags: "layer_apply", gravity: "north", y },
    ];
  }
  return client().url("movva/story", {
    sign_url: true,
    format: "jpg",
    transformation: [
      { width: 1080, height: 1920, crop: "fill" },
      ...line("MOVVA", 94, 115, "d3ff54"),
      ...line(name, 84, 470),
      ...line(km.toLocaleString("pt-BR") + " km", 178, 640, "d3ff54"),
      ...line("Região dos Lagos", 46, 935),
      ...(logo
        ? [
            { overlay: logo.replaceAll("/", ":") },
            { width: 410, height: 180, crop: "fit" },
            { flags: "layer_apply", gravity: "south", y: 110 },
          ]
        : []),
      { quality: "auto" },
    ],
  });
}
export async function teamImage(jpeg:string, me:string) {
  const r=await client().uploader.upload("data:image/jpeg;base64,"+jpeg,{
    public_id:"movva/amb-"+me+"/"+randomUUID(),type:"upload",overwrite:false,allowed_formats:["jpg"],
  });
  return {asset:r.public_id};
}
export async function saveAthletePhoto(jpeg: string, name: string) {
  check(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET,
    "Envio de imagens ainda não configurado.",
  );
  const r = await client().uploader.upload("data:image/jpeg;base64," + jpeg, {
    public_id: "movva/athletes/" + name,
    type: "authenticated",
    overwrite: false,
    allowed_formats: ["jpg"],
  });
  return r.public_id;
}
export async function dropAthletePhoto(id: string) {
  await client()
    .uploader.destroy(id, { type: "authenticated", invalidate: true })
    .catch(() => console.warn("Foto antiga não removida"));
}
export async function dropMedia(list: { id: string; private: boolean }[]) {
  if (!list.length || !process.env.CLOUDINARY_API_SECRET) return;
  const api = client();
  for (const m of list)
    await api.uploader
      .destroy(m.id, { type: m.private ? "authenticated" : "upload", invalidate: true })
      .catch(() => console.error("Imagem de conta excluída não removida do Cloudinary"));
}
export function athletePhotoUrl(id: string) {
  return client().url(id, {
    type: "authenticated",
    sign_url: true,
    width: 320,
    height: 320,
    crop: "fill",
    quality: "auto",
    fetch_format: "jpg",
  });
}
