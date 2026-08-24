import pino from "pino";

const isProduction = process.env.NODE_ENV === "production";

const SENSITIVE_KEY_PATTERN = /cookie|authorization/i;

/**
 * Cookie・Authorization 等の認証情報を再帰的にマスクしたコピーを返す。
 * HoYoLab クライアント等が使い回すオブジェクトを直接書き換えないよう、必ず新しいオブジェクトを構築する。
 */
const redactSensitive = (value: unknown, depth = 0): unknown => {
  if (depth > 6 || value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    result[key] = SENSITIVE_KEY_PATTERN.test(key)
      ? "[Redacted]"
      : redactSensitive(val, depth + 1);
  }
  return result;
};

export const logger = pino({
  level: isProduction ? "info" : "debug",
  redact: {
    paths: ["token"],
  },
  serializers: {
    // node-hoyolab 等が投げるエラーは HTTP リクエストヘッダー (Cookie) を
    // プロパティに保持していることがあるため、標準シリアライザの結果からも再帰的にマスクする
    err: (err: Error) => redactSensitive(pino.stdSerializers.err(err)),
  },
  transport: isProduction
    ? undefined
    : {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:standard",
        },
      },
});
