import { prisma } from './prisma';
import { Sentiment, MessageSource } from '@prisma/client';
import { bitrix24Service } from './bitrix24';
import { hhruService } from './hhru';
import { yandexGptService } from './yandexGpt';

export async function syncBitrixMessages(): Promise<{ messagesProcessed: number; errors: string[] }> {
  const errors: string[] = [];
  let messagesProcessed = 0;

  const syncLog = await prisma.syncLog.create({
    data: {
      status: 'RUNNING',
      source: MessageSource.BITRIX24
    }
  });

  try {
    console.log('[Bitrix24 Sync] Starting message synchronization...');

    const operators = await bitrix24Service.getOperators();
    console.log(`[Bitrix24 Sync] Found ${operators.length} operators`);

    for (const operator of operators) {
      try {
        const externalId = `bitrix_${operator.ID}`;

        let employee = await prisma.employee.findUnique({
          where: { externalId }
        });

        if (!employee) {
          employee = await prisma.employee.create({
            data: {
              externalId,
              source: MessageSource.BITRIX24,
              name: `${operator.NAME} ${operator.LAST_NAME}`.trim(),
              department: operator.WORK_DEPARTMENT || null,
              avatarUrl: operator.PERSONAL_PHOTO || null,
              isActive: operator.ACTIVE
            }
          });
          console.log(`[Bitrix24 Sync] Created employee: ${employee.name}`);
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
        console.log(`[Bitrix24 Sync] Found ${messages.length} messages for ${employee.name}`);

        for (const message of messages) {
          const existingMessage = await prisma.message.findUnique({
            where: {
              externalId_source: {
                externalId: message.id,
                source: MessageSource.BITRIX24
              }
            }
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
              externalId: message.id,
              source: MessageSource.BITRIX24,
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
        console.error(`[Bitrix24 Sync] ${errorMsg}`);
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

    console.log(`[Bitrix24 Sync] Completed. Processed ${messagesProcessed} messages.`);
  } catch (error) {
    const errorMsg = `Sync failed: ${error}`;
    console.error(`[Bitrix24 Sync] ${errorMsg}`);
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

export async function syncHHMessages(): Promise<{ messagesProcessed: number; errors: string[] }> {
  const errors: string[] = [];
  let messagesProcessed = 0;

  const syncLog = await prisma.syncLog.create({
    data: {
      status: 'RUNNING',
      source: MessageSource.HHRU
    }
  });

  try {
    console.log('[HH.ru Sync] Starting message synchronization...');

    const me = await hhruService.getCurrentUser();

    if (!me.employer) {
      throw new Error('HH.ru account is not an employer account');
    }

    const externalId = `hh_${me.employer.id}_${me.id}`;

    let employee = await prisma.employee.findUnique({
      where: { externalId }
    });

    const employeeName = `${me.first_name} ${me.last_name}`.trim() || me.email || 'HH.ru Manager';

    if (!employee) {
      employee = await prisma.employee.create({
        data: {
          externalId,
          source: MessageSource.HHRU,
          name: employeeName,
          department: me.employer.name,
          isActive: true
        }
      });
      console.log(`[HH.ru Sync] Created employee: ${employee.name}`);
    } else {
      await prisma.employee.update({
        where: { id: employee.id },
        data: {
          name: employeeName,
          department: me.employer.name
        }
      });
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);

    const negotiations = await hhruService.getAllNegotiationMessages(undefined, yesterday);
    console.log(`[HH.ru Sync] Found ${negotiations.length} negotiations with employer messages`);

    for (const negotiation of negotiations) {
      for (const message of negotiation.messages) {
        try {
          const messageExternalId = `${negotiation.negotiationId}_${message.id}`;

          const existingMessage = await prisma.message.findUnique({
            where: {
              externalId_source: {
                externalId: messageExternalId,
                source: MessageSource.HHRU
              }
            }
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
              externalId: messageExternalId,
              source: MessageSource.HHRU,
              content: message.text,
              sentiment: sentimentMap[sentimentResult.sentiment],
              score: sentimentResult.score,
              reason: sentimentResult.reason,
              employeeId: employee.id,
              messageDate: new Date(message.created_at)
            }
          });

          messagesProcessed++;
        } catch (msgError) {
          const errorMsg = `Error processing message ${message.id}: ${msgError}`;
          console.error(`[HH.ru Sync] ${errorMsg}`);
          errors.push(errorMsg);
        }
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

    console.log(`[HH.ru Sync] Completed. Processed ${messagesProcessed} messages.`);
  } catch (error) {
    const errorMsg = `HH.ru Sync failed: ${error}`;
    console.error(`[HH.ru Sync] ${errorMsg}`);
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

export async function syncMessages(): Promise<{ messagesProcessed: number; errors: string[] }> {
  const results = {
    messagesProcessed: 0,
    errors: [] as string[]
  };

  // Sync Bitrix24 if configured
  if (process.env.BITRIX24_WEBHOOK_URL) {
    console.log('[Sync] Syncing Bitrix24...');
    const bitrixResult = await syncBitrixMessages();
    results.messagesProcessed += bitrixResult.messagesProcessed;
    results.errors.push(...bitrixResult.errors);
  }

  // Sync HH.ru if configured
  if (process.env.HH_ACCESS_TOKEN) {
    console.log('[Sync] Syncing HH.ru...');
    const hhResult = await syncHHMessages();
    results.messagesProcessed += hhResult.messagesProcessed;
    results.errors.push(...hhResult.errors);
  }

  return results;
}

export async function getLastSyncStatus(source?: MessageSource) {
  return prisma.syncLog.findFirst({
    where: source ? { source } : undefined,
    orderBy: { startedAt: 'desc' }
  });
}
