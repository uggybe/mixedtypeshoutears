import { PrismaClient, Sentiment } from '@prisma/client';

const prisma = new PrismaClient();

export interface LosadaResult {
  index: number | null;
  positiveCount: number;
  negativeCount: number;
  neutralCount: number;
  totalMessages: number;
  effectiveness: 'excellent' | 'good' | 'needs_improvement' | 'critical' | 'insufficient_data';
  description: string;
}

export interface TrendPoint {
  date: string;
  index: number | null;
  positiveCount: number;
  negativeCount: number;
}

class LosadaIndexService {
  calculateIndex(positiveCount: number, negativeCount: number): number | null {
    if (negativeCount === 0) {
      return positiveCount > 0 ? positiveCount : null;
    }
    return positiveCount / negativeCount;
  }

  getEffectiveness(index: number | null): LosadaResult['effectiveness'] {
    if (index === null) {
      return 'insufficient_data';
    }

    if (index >= 2.9 && index <= 6.0) {
      return 'excellent';
    } else if (index >= 2.0 && index < 2.9) {
      return 'good';
    } else if (index >= 1.0 && index < 2.0) {
      return 'needs_improvement';
    } else {
      return 'critical';
    }
  }

  getDescription(effectiveness: LosadaResult['effectiveness'], index: number | null): string {
    const descriptions = {
      excellent: `Отличный баланс коммуникации (индекс: ${index?.toFixed(2)}). Оптимальное соотношение позитивных и негативных сообщений.`,
      good: `Хороший уровень коммуникации (индекс: ${index?.toFixed(2)}). Рекомендуется немного увеличить долю позитивных сообщений.`,
      needs_improvement: `Требуется улучшение (индекс: ${index?.toFixed(2)}). Слишком много негативных сообщений относительно позитивных.`,
      critical: `Критический уровень (индекс: ${index?.toFixed(2)}). Необходимо срочно пересмотреть стиль коммуникации.`,
      insufficient_data: 'Недостаточно данных для расчёта индекса.'
    };

    return descriptions[effectiveness];
  }

  async getEmployeeLosadaIndex(employeeId: string, dateFrom?: Date, dateTo?: Date): Promise<LosadaResult> {
    const where: Record<string, unknown> = { employeeId };

    if (dateFrom || dateTo) {
      where.messageDate = {};
      if (dateFrom) (where.messageDate as Record<string, Date>).gte = dateFrom;
      if (dateTo) (where.messageDate as Record<string, Date>).lte = dateTo;
    }

    const sentimentCounts = await prisma.message.groupBy({
      by: ['sentiment'],
      where,
      _count: { sentiment: true }
    });

    let positiveCount = 0;
    let negativeCount = 0;
    let neutralCount = 0;

    for (const item of sentimentCounts) {
      switch (item.sentiment) {
        case Sentiment.POSITIVE:
          positiveCount = item._count.sentiment;
          break;
        case Sentiment.NEGATIVE:
          negativeCount = item._count.sentiment;
          break;
        case Sentiment.NEUTRAL:
          neutralCount = item._count.sentiment;
          break;
      }
    }

    const totalMessages = positiveCount + negativeCount + neutralCount;
    const index = this.calculateIndex(positiveCount, negativeCount);
    const effectiveness = this.getEffectiveness(index);
    const description = this.getDescription(effectiveness, index);

    return {
      index,
      positiveCount,
      negativeCount,
      neutralCount,
      totalMessages,
      effectiveness,
      description
    };
  }

  async getOverallLosadaIndex(dateFrom?: Date, dateTo?: Date): Promise<LosadaResult> {
    const where: Record<string, unknown> = {};

    if (dateFrom || dateTo) {
      where.messageDate = {};
      if (dateFrom) (where.messageDate as Record<string, Date>).gte = dateFrom;
      if (dateTo) (where.messageDate as Record<string, Date>).lte = dateTo;
    }

    const sentimentCounts = await prisma.message.groupBy({
      by: ['sentiment'],
      where,
      _count: { sentiment: true }
    });

    let positiveCount = 0;
    let negativeCount = 0;
    let neutralCount = 0;

    for (const item of sentimentCounts) {
      switch (item.sentiment) {
        case Sentiment.POSITIVE:
          positiveCount = item._count.sentiment;
          break;
        case Sentiment.NEGATIVE:
          negativeCount = item._count.sentiment;
          break;
        case Sentiment.NEUTRAL:
          neutralCount = item._count.sentiment;
          break;
      }
    }

    const totalMessages = positiveCount + negativeCount + neutralCount;
    const index = this.calculateIndex(positiveCount, negativeCount);
    const effectiveness = this.getEffectiveness(index);
    const description = this.getDescription(effectiveness, index);

    return {
      index,
      positiveCount,
      negativeCount,
      neutralCount,
      totalMessages,
      effectiveness,
      description
    };
  }

  async getTrends(employeeId?: string, days = 30): Promise<TrendPoint[]> {
    const trends: TrendPoint[] = [];
    const today = new Date();

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);

      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);

      const where: Record<string, unknown> = {
        messageDate: {
          gte: date,
          lt: nextDate
        }
      };

      if (employeeId) {
        where.employeeId = employeeId;
      }

      const sentimentCounts = await prisma.message.groupBy({
        by: ['sentiment'],
        where,
        _count: { sentiment: true }
      });

      let positiveCount = 0;
      let negativeCount = 0;

      for (const item of sentimentCounts) {
        if (item.sentiment === Sentiment.POSITIVE) {
          positiveCount = item._count.sentiment;
        } else if (item.sentiment === Sentiment.NEGATIVE) {
          negativeCount = item._count.sentiment;
        }
      }

      trends.push({
        date: date.toISOString().split('T')[0],
        index: this.calculateIndex(positiveCount, negativeCount),
        positiveCount,
        negativeCount
      });
    }

    return trends;
  }
}

export const losadaIndexService = new LosadaIndexService();
