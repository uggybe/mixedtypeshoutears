import { useState, useEffect } from 'react';
import type { Message } from '../services/api';
import { getEmployeeMessages } from '../services/api';

interface MessagesListProps {
  employeeId: string;
}

const sentimentColors: Record<string, string> = {
  POSITIVE: 'bg-green-100 text-green-800 border-green-200',
  NEUTRAL: 'bg-gray-100 text-gray-800 border-gray-200',
  NEGATIVE: 'bg-red-100 text-red-800 border-red-200',
};

const sentimentLabels: Record<string, string> = {
  POSITIVE: 'Позитивное',
  NEUTRAL: 'Нейтральное',
  NEGATIVE: 'Негативное',
};

export default function MessagesList({ employeeId }: MessagesListProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filter, setFilter] = useState<string>('');

  useEffect(() => {
    loadMessages();
  }, [employeeId, page, filter]);

  const loadMessages = async () => {
    setLoading(true);
    try {
      const data = await getEmployeeMessages(employeeId, page, filter || undefined);
      setMessages(data.messages);
      setTotalPages(data.pagination.totalPages);
    } catch (error) {
      console.error('Failed to load messages:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {['', 'POSITIVE', 'NEUTRAL', 'NEGATIVE'].map((s) => (
          <button
            key={s}
            onClick={() => {
              setFilter(s);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              filter === s
                ? 'bg-indigo-600 text-white'
                : 'bg-white text-gray-700 hover:bg-gray-100 border'
            }`}
          >
            {s === '' ? 'Все' : sentimentLabels[s]}
          </button>
        ))}
      </div>

      {messages.length === 0 ? (
        <div className="text-center text-gray-500 py-8">
          Сообщения не найдены
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`p-4 rounded-lg border ${sentimentColors[message.sentiment]}`}
            >
              <div className="flex justify-between items-start mb-2">
                <span className="text-xs font-medium">
                  {sentimentLabels[message.sentiment]} ({message.score.toFixed(2)})
                </span>
                <span className="text-xs opacity-75">
                  {new Date(message.messageDate).toLocaleString('ru-RU')}
                </span>
              </div>
              <p className="text-sm">{message.content}</p>
              {message.reason && (
                <p className="mt-2 text-xs opacity-75 italic">{message.reason}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 rounded-lg bg-white border text-sm disabled:opacity-50"
          >
            Назад
          </button>
          <span className="px-3 py-1.5 text-sm">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 rounded-lg bg-white border text-sm disabled:opacity-50"
          >
            Вперёд
          </button>
        </div>
      )}
    </div>
  );
}
