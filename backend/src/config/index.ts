import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const configSchema = z.object({
  port: z.coerce.number().default(3001),
  bitrix24WebhookUrl: z.string().url(),
  yandexGptApiKey: z.string().min(1),
  yandexGptFolderId: z.string().min(1),
  syncCron: z.string().default('0 0 * * *'),
  databaseUrl: z.string().min(1),
});

const configData = {
  port: process.env.PORT,
  bitrix24WebhookUrl: process.env.BITRIX24_WEBHOOK_URL,
  yandexGptApiKey: process.env.YANDEX_GPT_API_KEY,
  yandexGptFolderId: process.env.YANDEX_GPT_FOLDER_ID,
  syncCron: process.env.SYNC_CRON,
  databaseUrl: process.env.DATABASE_URL,
};

export const config = configSchema.parse(configData);
