import type { VercelRequest, VercelResponse } from '@vercel/node';
import { prisma } from '../../lib/prisma';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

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
}
