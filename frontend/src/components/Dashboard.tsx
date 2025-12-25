import { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import type { Overview, TrendPoint } from '../services/api';
import { getOverview, getTrends, startSync, getSyncStatus } from '../services/api';
import LosadaGauge from './LosadaGauge';

const COLORS = ['#22c55e', '#6b7280', '#ef4444'];

export default function Dashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [period, setPeriod] = useState<string>('month');
  const [syncing, setSyncing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [period]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [overviewData, trendsData] = await Promise.all([
        getOverview(period),
        getTrends(30),
      ]);
      setOverview(overviewData);
      setTrends(trendsData);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async () => {
    setSyncing(true);
    try {
      await startSync();
      const checkStatus = async () => {
        const status = await getSyncStatus();
        if (status.isSyncing) {
          setTimeout(checkStatus, 2000);
        } else {
          setSyncing(false);
          loadData();
        }
      };
      setTimeout(checkStatus, 2000);
    } catch (error) {
      console.error('Sync failed:', error);
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!overview) {
    return <div className="text-center text-gray-500">Не удалось загрузить данные</div>;
  }

  const pieData = [
    { name: 'Позитивные', value: overview.overall.stats.positive },
    { name: 'Нейтральные', value: overview.overall.stats.neutral },
    { name: 'Негативные', value: overview.overall.stats.negative },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {['week', 'month', 'quarter'].map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                period === p
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              {p === 'week' ? 'Неделя' : p === 'month' ? 'Месяц' : 'Квартал'}
            </button>
          ))}
        </div>

        <button
          onClick={handleSync}
          disabled={syncing}
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {syncing ? 'Синхронизация...' : 'Синхронизировать'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow-sm border p-6">
          <h3 className="text-sm font-medium text-gray-500 mb-4">Общий индекс Лосада</h3>
          <div className="flex justify-center">
            <LosadaGauge
              value={overview.overall.losadaIndex}
              effectiveness={overview.overall.effectiveness}
              size="lg"
            />
          </div>
          <p className="mt-4 text-sm text-gray-600 text-center">
            {overview.overall.description}
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm border p-6">
          <h3 className="text-sm font-medium text-gray-500 mb-4">Распределение тональности</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={40}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
              >
                {pieData.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex justify-center gap-4 mt-2 text-sm">
            <span className="text-green-600">+ {overview.overall.stats.positive}</span>
            <span className="text-gray-500">~ {overview.overall.stats.neutral}</span>
            <span className="text-red-600">- {overview.overall.stats.negative}</span>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border p-6">
          <h3 className="text-sm font-medium text-gray-500 mb-4">Сотрудники</h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-green-600">Отлично</span>
              <span className="font-semibold">{overview.employees.byEffectiveness.excellent}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-blue-600">Хорошо</span>
              <span className="font-semibold">{overview.employees.byEffectiveness.good}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-yellow-600">Требует улучшения</span>
              <span className="font-semibold">{overview.employees.byEffectiveness.needsImprovement}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-red-600">Критично</span>
              <span className="font-semibold">{overview.employees.byEffectiveness.critical}</span>
            </div>
          </div>
          <div className="mt-4 pt-4 border-t">
            <span className="text-gray-500 text-sm">Всего: {overview.employees.total}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border p-6">
        <h3 className="text-sm font-medium text-gray-500 mb-4">Тренд индекса за 30 дней</h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={trends}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickFormatter={(value) => new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}
            />
            <YAxis domain={[0, 'auto']} />
            <Tooltip
              labelFormatter={(value) => new Date(value).toLocaleDateString('ru-RU')}
              formatter={(value) => [typeof value === 'number' ? value.toFixed(2) : 'Нет данных', 'Индекс']}
            />
            <Line
              type="monotone"
              dataKey="index"
              stroke="#6366f1"
              strokeWidth={2}
              dot={false}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {overview.lastSync && (
        <div className="text-center text-sm text-gray-500">
          Последняя синхронизация:{' '}
          {new Date(overview.lastSync.completedAt || overview.lastSync.startedAt).toLocaleString('ru-RU')}
          {' | '}
          Сообщений: {overview.lastSync.messagesCount}
        </div>
      )}
    </div>
  );
}
