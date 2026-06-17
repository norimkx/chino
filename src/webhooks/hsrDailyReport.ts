import { getLogger } from "@/lib/context";
import { wrapCronJob } from "@/lib/contextHelper";
import { hsr } from "@/lib/hoyolab";
import { DiscordWebhook } from "@/types/chino";
import { CronJob } from "cron";
import { EmbedBuilder, WebhookClient } from "discord.js";
import { IHSRNote } from "node-hoyolab";

interface ExtendedHSRNote extends IHSRNote {
  current_stamina: number;
  max_stamina: number;
  stamina_recover_time: number;
  stamina_full_ts: number;
  current_train_score: number;
  max_train_score: number;
}

export const webhook: DiscordWebhook = {
  execute: (webhookClient) => {
    CronJob.from({
      cronTime: "0 0 20 * * *", // 毎日20:00 (JST) に実行
      timeZone: "Asia/Tokyo",
      onTick: wrapCronJob("HsrDailyReport", async () => {
        const logger = getLogger();

        try {
          const rawNote = await hsr.record.note();
          const hsrNote = rawNote as ExtendedHSRNote;
          logger.info({ hsrNote }, "Fetched hsr note");

          await sendDailyReport(webhookClient, hsrNote);
        } catch (err) {
          await webhookClient.send(
            "【スタレ】デイリーレポートの作成に失敗しました",
          );
          throw err;
          // エラーログはラップ関数側で出力する
        }
      }),
      start: true,
    });
  },
};

/**
 * 毎日20時の定期ステータスを通知する。
 */
const sendDailyReport = async (
  webhookClient: WebhookClient,
  note: ExtendedHSRNote,
): Promise<void> => {
  const logger = getLogger();

  // 1. 開拓力情報のフォーマット
  const staminaStatus = `${note.current_stamina.toFixed()} / ${note.max_stamina.toFixed()}`;

  let staminaRecoveryInfo = "";
  if (note.current_stamina >= note.max_stamina) {
    staminaRecoveryInfo = "上限に達しました";
  } else {
    staminaRecoveryInfo = [
      `上限回復: <t:${note.stamina_full_ts.toFixed()}:s> (<t:${note.stamina_full_ts.toFixed()}:R>)`,
    ].join("\n");
  }

  // 2. デイリー訓練進捗のフォーマット
  const isDailyCleared = note.current_train_score >= note.max_train_score;
  const dailyStatus = isDailyCleared
    ? `✅ 完了 (${note.current_train_score.toFixed()} / ${note.max_train_score.toFixed()})`
    : `⚠️ 未完了 (${note.current_train_score.toFixed()} / ${note.max_train_score.toFixed()})`;

  // 3. Embedの構築
  const embed = new EmbedBuilder()
    .setTitle("🌟 スタレ デイリーレポート")
    .setColor(isDailyCleared ? 0x4caf50 : 0xff9800) // デイリー完了時は緑、未完了時はオレンジ
    .addFields(
      {
        name: "🔋 開拓力",
        value: `**${staminaStatus}**\n${staminaRecoveryInfo}`,
        inline: false,
      },
      {
        name: "📅 デイリー訓練",
        value: dailyStatus,
        inline: false,
      },
    )
    .setTimestamp();

  // Webhook経由でEmbedを送信
  const message = await webhookClient.send({
    embeds: [embed],
  });

  logger.info(
    {
      messageId: message.id,
      currentStamina: note.current_stamina,
      dailyScore: note.current_train_score,
    },
    "Notified hsr daily report",
  );
};
