import { Link } from 'react-router-dom';
import type { Employee } from '../services/api';
import LosadaGauge from './LosadaGauge';

interface EmployeeCardProps {
  employee: Employee;
}

export default function EmployeeCard({ employee }: EmployeeCardProps) {
  return (
    <Link
      to={`/employee/${employee.id}`}
      className="block bg-white rounded-lg shadow-sm border hover:shadow-md transition-shadow p-6"
    >
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0">
          {employee.avatarUrl ? (
            <img
              src={employee.avatarUrl}
              alt={employee.name}
              className="w-12 h-12 rounded-full"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold">
              {employee.name.charAt(0)}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="text-lg font-semibold text-gray-900 truncate">
            {employee.name}
          </h3>
          {employee.department && (
            <p className="text-sm text-gray-500">{employee.department}</p>
          )}

          <div className="mt-3 flex items-center gap-4 text-sm">
            <span className="text-green-600">
              + {employee.stats.positive}
            </span>
            <span className="text-gray-500">
              ~ {employee.stats.neutral}
            </span>
            <span className="text-red-600">
              - {employee.stats.negative}
            </span>
          </div>
        </div>

        <div className="flex-shrink-0">
          <LosadaGauge
            value={employee.losadaIndex}
            effectiveness={employee.effectiveness}
            size="sm"
          />
        </div>
      </div>
    </Link>
  );
}
