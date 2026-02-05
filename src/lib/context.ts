import { logger } from "@/lib/logger";
import { AsyncLocalStorage } from "node:async_hooks";
import { Logger } from "pino";

export interface LogContext {
  requestId: string;
  logger: Logger;
}

export const storage = new AsyncLocalStorage<LogContext>();

/**
 * 現在のコンテキストからロガーを取得する。
 * コンテキストが存在しない場合、デフォルトのロガーを返す。
 */
export const getLogger = (): Logger => {
  const store = storage.getStore();
  return store ? store.logger : logger;
};
