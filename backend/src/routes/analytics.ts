import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { losadaIndexService } from '../services/losadaIndex.js';
import { getLastSyncStatus } from '../jobs/syncMessages.js';

const router = Router();
const prisma = new PrismaClient();

router.get('/overview', async (req, res) => {
  try {
    const { period } = req.query;

    let dateFrom: Date | undefined;
    const now = new Date();

    switch (period) {
      case 'week':
        dateFrom = new Date(now.setDate(now.getDate() - 7));
        break;
      case 'month':
        dateFrom = new Date(now.setMonth(now.getMonth() - 1));
        break;
      case 'quarter':
        dateFrom = new Date(now.setMonth(now.getMonth() - 3));
        break;
    }

    const overallLosada = await losadaIndexService.getOverallLosadaIndex(dateFrom);

    const activeEmployees = await prisma.employee.count({
      where: { isActive: true }
    });

    const lastSync = await getLastSyncStatus();

    const employees = await prisma.employee.findMany({
      where: { isActive: true }
    });

    let excellentCount = 0;
    let goodCount = 0;
    let needsImprovementCount = 0;
    let criticalCount = 0;

    for (const employee of employees) {
      const result = await losadaIndexService.getEmployeeLosadaIndex(
        employee.id,
        dateFrom
      );

      switch (result.effectiveness) {
        case 'excellent':
          excellentCount++;
          break;
        case 'good':
          goodCount++;
          break;
        case 'needs_improvement':
          needsImprovementCount++;
          break;
        case 'critical':
          criticalCount++;
          break;
      }
    }

    res.json({
      overall: {
        losadaIndex: overallLosada.index,
        effectiveness: overallLosada.effectiveness,
        description: overallLosada.description,
        stats: {
          positive: overallLosada.positiveCount,
          negative: overallLosada.negativeCount,
          neutral: overallLosada.neutralCount,
          total: overallLosada.totalMessages
        }
      },
      employees: {
        total: activeEmployees,
        byEffectiveness: {
          excellent: excellentCount,
          good: goodCount,
          needsImprovement: needsImprovementCount,
          critical: criticalCount
        }
      },
      lastSync: lastSync ? {
        status: lastSync.status,
        startedAt: lastSync.startedAt,
        completedAt: lastSync.completedAt,
        messagesCount: lastSync.messagesCount
      } : null
    });
  } catch (error) {
    console.error('Error fetching overview:', error);
    res.status(500).json({ error: 'Failed to fetch overview' });
  }
});

router.get('/trends', async (req, res) => {
  try {
    const { days = '30', employeeId } = req.query;
    const daysNum = parseInt(days as string, 10);

    const trends = await losadaIndexService.getTrends(
      employeeId as string | undefined,
      daysNum
    );

    res.json(trends);
  } catch (error) {
    console.error('Error fetching trends:', error);
    res.status(500).json({ error: 'Failed to fetch trends' });
  }
});

router.get('/distribution', async (req, res) => {
  try {
    const distribution = await prisma.message.groupBy({
      by: ['sentiment'],
      _count: { sentiment: true }
    });

    const result = {
      positive: 0,
      neutral: 0,
      negative: 0
    };

    for (const item of distribution) {
      result[item.sentiment.toLowerCase() as keyof typeof result] = item._count.sentiment;
    }

    res.json(result);
  } catch (error) {
    console.error('Error fetching distribution:', error);
    res.status(500).json({ error: 'Failed to fetch distribution' });
  }
});

export default router;
