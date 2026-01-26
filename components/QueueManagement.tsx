'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';

interface QueueAppointment {
  id: string;
  customerName: string;
  service: { id: string; name: string; duration: number; requiredStaffType: string };
  appointmentDate: string;
  queuePosition: number | null;
}

interface Staff {
  id: string;
  name: string;
  serviceType: string;
  dailyCapacity: number;
  availability: string;
}

export default function QueueManagement({ onUpdate }: { onUpdate?: () => void }) {
  const [queue, setQueue] = useState<QueueAppointment[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [appointmentsRes, staffRes] = await Promise.all([
        fetch('/api/appointments'),
        fetch('/api/staff'),
      ]);

      const appointments = await appointmentsRes.json();
      const staffData = await staffRes.json();

      setQueue(
        appointments
          .filter((apt: any) => apt.inQueue)
          .sort((a: any, b: any) => {
            if (a.queuePosition && b.queuePosition) {
              return a.queuePosition - b.queuePosition;
            }
            return new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime();
          })
      );
      setStaff(staffData.filter((s: Staff) => s.availability === 'Available'));
    } catch (error) {
      console.error('Error fetching queue:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (staffId: string) => {
    setAssigning(staffId);
    try {
      const response = await fetch('/api/queue/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ staffId }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.error || 'Error assigning appointment');
        return;
      }

      fetchData();
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Error assigning appointment:', error);
      alert('An error occurred. Please try again.');
    } finally {
      setAssigning(null);
    }
  };

  const getEligibleCount = (staffId: string) => {
    const s = staff.find((st) => st.id === staffId);
    if (!s) return 0;

    return queue.filter((apt) => apt.service.requiredStaffType === s.serviceType).length;
  };

  if (loading) return <div className="text-center py-12">Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Waiting Queue</h2>
        <button
          onClick={fetchData}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
        >
          Refresh
        </button>
      </div>

      {queue.length === 0 ? (
        <div className="bg-white shadow rounded-lg p-12 text-center">
          <p className="text-gray-500 text-lg">No appointments in the waiting queue</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="bg-white shadow rounded-lg overflow-hidden">
            <div className="px-6 py-4 bg-gray-50 border-b">
              <h3 className="text-lg font-medium text-gray-900">
                Queue ({queue.length} appointment{queue.length !== 1 ? 's' : ''})
              </h3>
            </div>
            <div className="divide-y divide-gray-200">
              {queue.map((apt) => (
                <div key={apt.id} className="p-6 hover:bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-4">
                        <div className="flex-shrink-0">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-indigo-100 text-indigo-800 font-medium text-sm">
                            {apt.queuePosition || '—'}
                          </span>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {apt.customerName}
                          </div>
                          <div className="text-sm text-gray-500">
                            {apt.service.name} • {format(new Date(apt.appointmentDate), 'MMM dd, yyyy HH:mm')}
                          </div>
                          <div className="text-xs text-gray-400 mt-1">
                            Requires: {apt.service.requiredStaffType}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white shadow rounded-lg overflow-hidden">
            <div className="px-6 py-4 bg-gray-50 border-b">
              <h3 className="text-lg font-medium text-gray-900">Assign From Queue</h3>
              <p className="text-sm text-gray-500 mt-1">
                Select a staff member to auto-assign the earliest eligible appointment
              </p>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {staff.map((s) => {
                  const eligibleCount = getEligibleCount(s.id);
                  return (
                    <div
                      key={s.id}
                      className="border border-gray-200 rounded-lg p-4 hover:border-indigo-300 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium text-gray-900">{s.name}</h4>
                        <span className="text-xs text-gray-500">{s.serviceType}</span>
                      </div>
                      <p className="text-sm text-gray-600 mb-3">
                        {eligibleCount} eligible appointment{eligibleCount !== 1 ? 's' : ''} in queue
                      </p>
                      <button
                        onClick={() => handleAssign(s.id)}
                        disabled={eligibleCount === 0 || assigning === s.id}
                        className="w-full bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                      >
                        {assigning === s.id ? 'Assigning...' : 'Assign From Queue'}
                      </button>
                    </div>
                  );
                })}
              </div>
              {staff.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No available staff members
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
