import type { VercelRequest, VercelResponse } from '@vercel/node';
import { prisma } from '../../../lib/prisma';
import { losadaIndexService } from '../../../lib/losadaIndex';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, period } = req.query;

    const employee = await prisma.employee.findUnique({
      where: { id: id as string }
    });

    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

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

    const losadaResult = await losadaIndexService.getEmployeeLosadaIndex(
      employee.id,
      dateFrom
    );

    const trends = await losadaIndexService.getTrends(employee.id, 30);

    res.json({
      ...employee,
      losadaIndex: losadaResult.index,
      effectiveness: losadaResult.effectiveness,
      description: losadaResult.description,
      stats: {
        positive: losadaResult.positiveCount,
        negative: losadaResult.negativeCount,
        neutral: losadaResult.neutralCount,
        total: losadaResult.totalMessages
      },
      trends
    });
  } catch (error) {
    console.error('Error fetching employee:', error);
    res.status(500).json({ error: 'Failed to fetch employee' });
  }
}
