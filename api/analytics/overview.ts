import type { VercelRequest, VercelResponse } from '@vercel/node';
import { prisma } from '../../lib/prisma';
import { losadaIndexService } from '../../lib/losadaIndex';
import { getLastSyncStatus } from '../../lib/syncMessages';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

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
}
