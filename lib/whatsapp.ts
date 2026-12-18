// Public registration links only. Strip prefilled messages and tracking.
export function registrationLink(value: unknown) {
  if (typeof value !== "string" || value.length > 1000) return "";
  if (
    /^(?:\+?55[ .-]?)?(?:\([1-9]\d\)|[1-9]\d)[ .-]?(?:9\d{4}|[2-5]\d{3})[ .-]?\d{4}$/.test(
      value.trim(),
    )
  ) {
    const digits = value.replace(/\D/g, "");
    return "https://wa.me/" + (digits.length <= 11 ? "55" : "") + digits;
  }
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" || u.username || u.password || u.port)
      return "";
    const host = u.hostname.replace(/^www\./, "");
    const path = u.pathname.replace(/\/$/, "");
    if (host === "chat.whatsapp.com" && /^\/[a-zA-Z0-9_-]{18,32}$/.test(path))
      return "https://chat.whatsapp.com" + path;
    if (host === "wa.me" && /^\/message\/[a-zA-Z0-9]{8,32}$/.test(path))
      return "https://wa.me" + path;
    const phone =
      host === "wa.me"
        ? path.slice(1)
        : ["api.whatsapp.com", "whatsapp.com"].includes(host) &&
            path === "/send"
          ? u.searchParams.get("phone")
          : "";
    return phone && /^55[1-9]\d(?:9\d{8}|[2-5]\d{7})$/.test(phone)
      ? "https://wa.me/" + phone
      : "";
  } catch {
    return "";
  }
}
export function whatsappHost(value: string) {
  try {
    return /(^|\.)(wa\.me|whatsapp\.com)$/i.test(new URL(value).hostname);
  } catch {
    return false;
  }
}
