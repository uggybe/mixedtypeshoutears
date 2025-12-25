import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import type { EmployeeDetail as EmployeeDetailType } from '../services/api';
import { getEmployee } from '../services/api';
import LosadaGauge from '../components/LosadaGauge';
import MessagesList from '../components/MessagesList';

export default function EmployeeDetail() {
  const { id } = useParams<{ id: string }>();
  const [employee, setEmployee] = useState<EmployeeDetailType | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<string>('month');

  useEffect(() => {
    if (id) {
      loadEmployee();
    }
  }, [id, period]);

  const loadEmployee = async () => {
    setLoading(true);
    try {
      const data = await getEmployee(id!, period);
      setEmployee(data);
    } catch (error) {
      console.error('Failed to load employee:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="text-center">
        <p className="text-gray-500 mb-4">Сотрудник не найден</p>
        <Link to="/" className="text-indigo-600 hover:underline">
          Вернуться на главную
        </Link>
      </div>
    );
  }

  const statsData = [
    { name: 'Позитивные', value: employee.stats.positive, fill: '#22c55e' },
    { name: 'Нейтральные', value: employee.stats.neutral, fill: '#6b7280' },
    { name: 'Негативные', value: employee.stats.negative, fill: '#ef4444' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          to="/"
          className="text-indigo-600 hover:text-indigo-800"
        >
          &larr; Назад
        </Link>
      </div>

      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex items-start gap-6">
          <div className="flex-shrink-0">
            {employee.avatarUrl ? (
              <img
                src={employee.avatarUrl}
                alt={employee.name}
                className="w-20 h-20 rounded-full"
              />
            ) : (
              <div className="w-20 h-20 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 text-2xl font-bold">
                {employee.name.charAt(0)}
              </div>
            )}
          </div>

          <div className="flex-1">
            <h1 className="text-2xl font-bold">{employee.name}</h1>
            {employee.department && (
              <p className="text-gray-500">{employee.department}</p>
            )}
            <p className="mt-2 text-gray-600">{employee.description}</p>
          </div>

          <div className="flex-shrink-0">
            <LosadaGauge
              value={employee.losadaIndex}
              effectiveness={employee.effectiveness}
              size="lg"
            />
          </div>
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        {['week', 'month', 'quarter'].map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              period === p
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100 border'
            }`}
          >
            {p === 'week' ? 'Неделя' : p === 'month' ? 'Месяц' : 'Квартал'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow-sm border p-6">
          <h3 className="text-sm font-medium text-gray-500 mb-4">Статистика сообщений</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={statsData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" />
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-4 text-center text-sm text-gray-500">
            Всего сообщений: {employee.stats.total}
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border p-6">
          <h3 className="text-sm font-medium text-gray-500 mb-4">Тренд индекса Лосада</h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={employee.trends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) =>
                  new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
                }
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
      </div>

      <div className="bg-white rounded-lg shadow-sm border p-6">
        <h3 className="text-lg font-semibold mb-4">Сообщения</h3>
        <MessagesList employeeId={employee.id} />
      </div>
    </div>
  );
}
