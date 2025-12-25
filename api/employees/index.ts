import type { VercelRequest, VercelResponse } from '@vercel/node';
import { prisma } from '../../lib/prisma';
import { losadaIndexService } from '../../lib/losadaIndex';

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

    const employees = await prisma.employee.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' }
    });

    const employeesWithIndex = await Promise.all(
      employees.map(async (employee) => {
        const losadaResult = await losadaIndexService.getEmployeeLosadaIndex(
          employee.id,
          dateFrom
        );

        return {
          ...employee,
          losadaIndex: losadaResult.index,
          effectiveness: losadaResult.effectiveness,
          description: losadaResult.description,
          stats: {
            positive: losadaResult.positiveCount,
            negative: losadaResult.negativeCount,
            neutral: losadaResult.neutralCount,
            total: losadaResult.totalMessages
          }
        };
      })
    );

    res.json(employeesWithIndex);
  } catch (error) {
    console.error('Error fetching employees:', error);
    res.status(500).json({ error: 'Failed to fetch employees' });
  }
}
