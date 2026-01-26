'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';

interface ActivityLog {
  id: string;
  action: string;
  createdAt: string;
}

export default function ActivityLog() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchLogs = async () => {
    try {
      const res = await fetch('/api/activity?limit=10');
      const data = await res.json();
      setLogs(data);
    } catch (error) {
      console.error('Error fetching activity logs:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return null;

  return (
    <div className="bg-white shadow rounded-lg">
      <div className="px-4 py-5 sm:p-6">
        <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
          Recent Activity
        </h3>
        <div className="space-y-3">
          {logs.length === 0 ? (
            <p className="text-sm text-gray-500">No recent activity</p>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="flex items-start gap-3 text-sm">
                <div className="flex-shrink-0 w-20 text-gray-500">
                  {format(new Date(log.createdAt), 'HH:mm a')}
                </div>
                <div className="flex-1 text-gray-700">{log.action}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
