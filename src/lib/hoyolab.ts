import {
  GenshinImpact,
  GenshinRegion,
  HonkaiStarRail,
  HsrRegion,
  LanguageEnum,
} from "node-hoyolab";

// HoYoLab Cookie
const ltokenV2 = process.env.LTOKEN_V2 ?? "";
const ltuidV2 = parseInt(process.env.LTUID_V2 ?? "");

// UID
const genshinUid = parseInt(process.env.GENSHIN_UID ?? "");
const hsrUid = parseInt(process.env.HSR_UID ?? "");

export const genshin = new GenshinImpact({
  cookie: { ltokenV2, ltuidV2 },
  lang: LanguageEnum.JAPANESE,
  region: GenshinRegion.ASIA,
  uid: genshinUid,
});

export const hsr = new HonkaiStarRail({
  cookie: { ltokenV2, ltuidV2 },
  lang: LanguageEnum.JAPANESE,
  region: HsrRegion.ASIA,
  uid: hsrUid,
});
