import { useEffect, useState } from 'react';
import Dashboard from '../components/Dashboard';
import EmployeeCard from '../components/EmployeeCard';
import type { Employee } from '../services/api';
import { getEmployees } from '../services/api';

export default function Home() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<string>('month');

  useEffect(() => {
    loadEmployees();
  }, [period]);

  const loadEmployees = async () => {
    setLoading(true);
    try {
      const data = await getEmployees(period);
      setEmployees(data);
    } catch (error) {
      console.error('Failed to load employees:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <Dashboard />

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">HR-специалисты</h2>
          <div className="flex gap-2">
            {['week', 'month', 'quarter'].map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                  period === p
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-100 border'
                }`}
              >
                {p === 'week' ? 'Неделя' : p === 'month' ? 'Месяц' : 'Квартал'}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
          </div>
        ) : employees.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            Сотрудники не найдены. Запустите синхронизацию.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {employees.map((employee) => (
              <EmployeeCard key={employee.id} employee={employee} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
