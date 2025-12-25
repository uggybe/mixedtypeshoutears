import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { losadaIndexService } from '../services/losadaIndex.js';

const router = Router();
const prisma = new PrismaClient();

router.get('/', async (req, res) => {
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
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { period } = req.query;

    const employee = await prisma.employee.findUnique({
      where: { id }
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
});

router.get('/:id/messages', async (req, res) => {
  try {
    const { id } = req.params;
    const { sentiment, page = '1', limit = '20' } = req.query;

    const pageNum = parseInt(page as string, 10);
    const limitNum = parseInt(limit as string, 10);
    const skip = (pageNum - 1) * limitNum;

    const where: Record<string, unknown> = { employeeId: id };

    if (sentiment && ['POSITIVE', 'NEUTRAL', 'NEGATIVE'].includes(sentiment as string)) {
      where.sentiment = sentiment;
    }

    const [messages, total] = await Promise.all([
      prisma.message.findMany({
        where,
        orderBy: { messageDate: 'desc' },
        skip,
        take: limitNum
      }),
      prisma.message.count({ where })
    ]);

    res.json({
      messages,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

export default router;
