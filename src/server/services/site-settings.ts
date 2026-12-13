import { prisma, newId, now } from "@/lib/db";
import { Err } from "@/lib/api/errors";
import { savePublicUpload } from "@/lib/local-storage";
import { readUploadedFile } from "./uploads";
import { cleanConfig, clearHeroCache, HERO_SLIDES_KEY } from "@/server/services/hero";

function isKnownKey(key: string) {
  const base = [
    "logo_image",
    "hero_image",
    "about_image",
    "about_video",
    "about_leadership_image",
  ];
  if (base.includes(key)) return true;
  // A79: the home header pictures (Site CMS → "Home header pictures") — they could not be saved before
  if (/^hero_slide_[1-5]$/.test(key)) return true;
  // A81: the header slides (JSON, Site CMS → "Home header")
  if (key === HERO_SLIDES_KEY) return true;
  if (key.startsWith("team_")) {
    return (
      key.endsWith("_image") ||
      key.endsWith("_name") ||
      key.endsWith("_title") ||
      key.endsWith("_bio")
    );
  }
  if (key.startsWith("partner_")) {
    return key.endsWith("_image") || key.endsWith("_name");
  }
  return false;
}

function isImageUploadKey(key: string) {
  if (key === "about_video") return false;
  if (
    ["logo_image", "hero_image", "about_image", "about_leadership_image"].includes(key)
  ) {
    return true;
  }
  if (/^hero_slide_[1-5]$/.test(key)) return true;
  if (key.startsWith("team_") && key.endsWith("_image")) return true;
  if (key.startsWith("partner_") && key.endsWith("_image")) return true;
  // A18: campaign slide / pop-up image (kept on the campaign, not as a site setting)
  if (key === "campaign_image") return true;
  // A81: a picture for one header slide (kept inside the slides list, not as a setting of its own)
  if (key === "hero_slide_image") return true;
  return false;
}

/** A25: Meta Pixel + Google Analytics IDs (scripts load only after the visitor accepts cookies) */
const MARKETING_KEYS = { meta_pixel_id: /^\d{5,20}$/, ga_measurement_id: /^G-[A-Z0-9]{4,16}$/ } as const;

export async function marketing() {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: Object.keys(MARKETING_KEYS) } } });
  return {
    meta_pixel_id: rows.find((r) => r.key === "meta_pixel_id")?.value ?? "",
    ga_measurement_id: rows.find((r) => r.key === "ga_measurement_id")?.value ?? "",
  };
}

export async function saveMarketing(input: Record<string, unknown>) {
  const t = now();
  for (const [key, rule] of Object.entries(MARKETING_KEYS)) {
    if (input[key] === undefined) continue;
    const value = String(input[key] ?? "").trim().toUpperCase().replace(/^G-/, "G-");
    const v = key === "meta_pixel_id" ? value.replace(/\s+/g, "") : value;
    if (v && !rule.test(v)) throw Err.invalidInput(key === "meta_pixel_id" ? "the Meta Pixel ID is a number (e.g. 123456789012345)" : "the Google Analytics ID looks like G-XXXXXXXXXX");
    if (!v) await prisma.siteSetting.deleteMany({ where: { key } });
    else await prisma.siteSetting.upsert({ where: { key }, create: { id: newId(), key, value: v, createdAt: t, updatedAt: t }, update: { value: v, updatedAt: t } });
  }
  return marketing();
}

export async function getMap() {
  try {
    const rows = await prisma.siteSetting.findMany();
    const data: Record<string, string> = {};
    for (const r of rows) {
      if (r.value) data[r.key] = r.value;
    }
    return data;
  } catch {
    // Table may not exist yet if Go AutoMigrate never ran against this DB.
    return {};
  }
}

export async function upsertImages(payload: Record<string, string>) {
  const t = now();
  for (const [key, raw] of Object.entries(payload)) {
    if (!isKnownKey(key)) throw Err.invalidInput(`unknown setting key: ${key}`);
    let value = raw;
    if (key === HERO_SLIDES_KEY) value = cleanConfig(String(value ?? ""));
    const existing = await prisma.siteSetting.findUnique({ where: { key } });
    if (existing) {
      await prisma.siteSetting.update({
        where: { key },
        data: { value: value ?? "", updatedAt: t },
      });
    } else {
      await prisma.siteSetting.create({
        data: { id: newId(), key, value: value ?? "", createdAt: t, updatedAt: t },
      });
    }
  }
  clearHeroCache();
  return getMap();
}

export async function uploadSiteImage(settingKey: string, file: File) {
  if (!isImageUploadKey(settingKey)) {
    throw Err.invalidInput("key does not accept image upload");
  }
  // E1: the type (and stored extension) comes from the picture's bytes, not its name
  const { buf, type } = await readUploadedFile(file, { imagesOnly: true });
  const saved = await savePublicUpload("website", buf, type);
  if (settingKey !== "campaign_image" && settingKey !== "hero_slide_image") await upsertImages({ [settingKey]: saved.url });
  return saved.url;
}

export { isKnownKey };
