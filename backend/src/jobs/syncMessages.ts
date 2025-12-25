import { PrismaClient, Sentiment } from '@prisma/client';
import { bitrix24Service } from '../services/bitrix24.js';
import { yandexGptService } from '../services/yandexGpt.js';

const prisma = new PrismaClient();

export async function syncMessages(): Promise<{ messagesProcessed: number; errors: string[] }> {
  const errors: string[] = [];
  let messagesProcessed = 0;

  const syncLog = await prisma.syncLog.create({
    data: { status: 'RUNNING' }
  });

  try {
    console.log('[Sync] Starting message synchronization...');

    const operators = await bitrix24Service.getOperators();
    console.log(`[Sync] Found ${operators.length} operators`);

    for (const operator of operators) {
      try {
        let employee = await prisma.employee.findUnique({
          where: { bitrixId: operator.ID }
        });

        if (!employee) {
          employee = await prisma.employee.create({
            data: {
              bitrixId: operator.ID,
              name: `${operator.NAME} ${operator.LAST_NAME}`.trim(),
              department: operator.WORK_DEPARTMENT || null,
              avatarUrl: operator.PERSONAL_PHOTO || null,
              isActive: operator.ACTIVE
            }
          });
          console.log(`[Sync] Created employee: ${employee.name}`);
        } else {
          await prisma.employee.update({
            where: { id: employee.id },
            data: {
              name: `${operator.NAME} ${operator.LAST_NAME}`.trim(),
              department: operator.WORK_DEPARTMENT || null,
              avatarUrl: operator.PERSONAL_PHOTO || null,
              isActive: operator.ACTIVE
            }
          });
        }

        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        yesterday.setHours(0, 0, 0, 0);

        const messages = await bitrix24Service.getOperatorMessages(operator.ID, yesterday);
        console.log(`[Sync] Found ${messages.length} messages for ${employee.name}`);

        for (const message of messages) {
          const existingMessage = await prisma.message.findUnique({
            where: { bitrixId: message.id }
          });

          if (existingMessage) {
            continue;
          }

          if (!message.text || message.text.trim().length < 5) {
            continue;
          }

          const sentimentResult = await yandexGptService.analyzeSentiment(message.text);

          const sentimentMap: Record<string, Sentiment> = {
            positive: Sentiment.POSITIVE,
            neutral: Sentiment.NEUTRAL,
            negative: Sentiment.NEGATIVE
          };

          await prisma.message.create({
            data: {
              bitrixId: message.id,
              content: message.text,
              sentiment: sentimentMap[sentimentResult.sentiment],
              score: sentimentResult.score,
              reason: sentimentResult.reason,
              employeeId: employee.id,
              messageDate: new Date(message.date)
            }
          });

          messagesProcessed++;
        }
      } catch (operatorError) {
        const errorMsg = `Error processing operator ${operator.ID}: ${operatorError}`;
        console.error(`[Sync] ${errorMsg}`);
        errors.push(errorMsg);
      }
    }

    await prisma.syncLog.update({
      where: { id: syncLog.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        messagesCount: messagesProcessed
      }
    });

    console.log(`[Sync] Completed. Processed ${messagesProcessed} messages.`);
  } catch (error) {
    const errorMsg = `Sync failed: ${error}`;
    console.error(`[Sync] ${errorMsg}`);
    errors.push(errorMsg);

    await prisma.syncLog.update({
      where: { id: syncLog.id },
      data: {
        status: 'FAILED',
        completedAt: new Date(),
        error: errorMsg
      }
    });
  }

  return { messagesProcessed, errors };
}

export async function getLastSyncStatus() {
  return prisma.syncLog.findFirst({
    orderBy: { startedAt: 'desc' }
  });
}
