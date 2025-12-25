import type { VercelRequest, VercelResponse } from '@vercel/node';
import { losadaIndexService } from '../../lib/losadaIndex';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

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
}
