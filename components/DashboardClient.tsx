'use client';

import { useEffect, useState } from 'react';
import { signOut } from 'next-auth/react';
import { format } from 'date-fns';
import Link from 'next/link';
import StaffManagement from './StaffManagement';
import ServiceManagement from './ServiceManagement';
import AppointmentManagement from './AppointmentManagement';
import QueueManagement from './QueueManagement';
import ActivityLog from './ActivityLog';

interface DashboardStats {
  totalToday: number;
  completed: number;
  pending: number;
  queueCount: number;
  staffLoad: Array<{
    id: string;
    name: string;
    current: number;
    capacity: number;
    status: string;
  }>;
}

export default function DashboardClient() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'staff' | 'services' | 'appointments' | 'queue'>('dashboard');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const today = format(new Date(), 'yyyy-MM-dd');
      
      const [appointmentsRes, staffRes, queueRes] = await Promise.all([
        fetch(`/api/appointments?date=${today}`),
        fetch('/api/staff'),
        fetch('/api/appointments?date=' + today),
      ]);

      const appointments = await appointmentsRes.json();
      const staff = await staffRes.json();
      const queueAppointments = appointments.filter((apt: any) => apt.inQueue);

      const todayAppointments = appointments.filter(
        (apt: any) => !apt.inQueue && apt.status !== 'Cancelled'
      );

      const staffLoad = staff.map((s: any) => {
        const todayCount = appointments.filter(
          (apt: any) => apt.staffId === s.id && apt.status !== 'Cancelled' && apt.status !== 'No-Show'
        ).length;
        return {
          id: s.id,
          name: s.name,
          current: todayCount,
          capacity: s.dailyCapacity,
          status: s.availability,
        };
      });

      setStats({
        totalToday: todayAppointments.length,
        completed: appointments.filter((apt: any) => apt.status === 'Completed').length,
        pending: appointments.filter((apt: any) => apt.status === 'Scheduled').length,
        queueCount: queueAppointments.length,
        staffLoad,
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex">
              <div className="flex-shrink-0 flex items-center">
                <h1 className="text-xl font-bold text-indigo-600">Smart Appointment Manager</h1>
              </div>
              <div className="hidden sm:ml-6 sm:flex sm:space-x-8">
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${
                    activeTab === 'dashboard'
                      ? 'border-indigo-500 text-gray-900'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Dashboard
                </button>
                <button
                  onClick={() => setActiveTab('staff')}
                  className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${
                    activeTab === 'staff'
                      ? 'border-indigo-500 text-gray-900'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Staff
                </button>
                <button
                  onClick={() => setActiveTab('services')}
                  className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${
                    activeTab === 'services'
                      ? 'border-indigo-500 text-gray-900'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Services
                </button>
                <button
                  onClick={() => setActiveTab('appointments')}
                  className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${
                    activeTab === 'appointments'
                      ? 'border-indigo-500 text-gray-900'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Appointments
                </button>
                <button
                  onClick={() => setActiveTab('queue')}
                  className={`inline-flex items-center px-1 pt-1 border-b-2 text-sm font-medium ${
                    activeTab === 'queue'
                      ? 'border-indigo-500 text-gray-900'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Queue
                </button>
              </div>
            </div>
            <div className="flex items-center">
              <button
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="text-gray-500 hover:text-gray-700 px-3 py-2 rounded-md text-sm font-medium"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        {activeTab === 'dashboard' && (
          <div>
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Dashboard</h2>
            
            {loading ? (
              <div className="text-center py-12">Loading...</div>
            ) : stats ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="bg-white overflow-hidden shadow rounded-lg">
                    <div className="p-5">
                      <div className="flex items-center">
                        <div className="flex-shrink-0">
                          <div className="text-2xl font-bold text-gray-900">{stats.totalToday}</div>
                        </div>
                        <div className="ml-5 w-0 flex-1">
                          <dl>
                            <dt className="text-sm font-medium text-gray-500 truncate">
                              Total Appointments Today
                            </dt>
                          </dl>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white overflow-hidden shadow rounded-lg">
                    <div className="p-5">
                      <div className="flex items-center">
                        <div className="flex-shrink-0">
                          <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
                        </div>
                        <div className="ml-5 w-0 flex-1">
                          <dl>
                            <dt className="text-sm font-medium text-gray-500 truncate">
                              Completed
                            </dt>
                          </dl>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white overflow-hidden shadow rounded-lg">
                    <div className="p-5">
                      <div className="flex items-center">
                        <div className="flex-shrink-0">
                          <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
                        </div>
                        <div className="ml-5 w-0 flex-1">
                          <dl>
                            <dt className="text-sm font-medium text-gray-500 truncate">
                              Pending
                            </dt>
                          </dl>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white overflow-hidden shadow rounded-lg">
                    <div className="p-5">
                      <div className="flex items-center">
                        <div className="flex-shrink-0">
                          <div className="text-2xl font-bold text-red-600">{stats.queueCount}</div>
                        </div>
                        <div className="ml-5 w-0 flex-1">
                          <dl>
                            <dt className="text-sm font-medium text-gray-500 truncate">
                              Waiting Queue
                            </dt>
                          </dl>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white shadow rounded-lg">
                  <div className="px-4 py-5 sm:p-6">
                    <h3 className="text-lg leading-6 font-medium text-gray-900 mb-4">
                      Staff Load Summary
                    </h3>
                    <div className="space-y-3">
                      {stats.staffLoad.map((staff) => (
                        <div key={staff.id} className="flex items-center justify-between">
                          <div className="flex items-center">
                            <span className="font-medium text-gray-900">{staff.name}</span>
                            <span className="ml-2 text-sm text-gray-500">
                              ({staff.status})
                            </span>
                          </div>
                          <div className="flex items-center">
                            <span className="text-sm text-gray-700">
                              {staff.current} / {staff.capacity}
                            </span>
                            <span className={`ml-2 text-sm font-medium ${
                              staff.current < staff.capacity
                                ? 'text-green-600'
                                : staff.current === staff.capacity
                                ? 'text-yellow-600'
                                : 'text-red-600'
                            }`}>
                              {staff.current < staff.capacity
                                ? '(OK)'
                                : staff.current === staff.capacity
                                ? '(Booked)'
                                : '(Over)'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <ActivityLog />
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">No data available</div>
            )}
          </div>
        )}

        {activeTab === 'staff' && <StaffManagement onUpdate={fetchStats} />}
        {activeTab === 'services' && <ServiceManagement />}
        {activeTab === 'appointments' && <AppointmentManagement onUpdate={fetchStats} />}
        {activeTab === 'queue' && <QueueManagement onUpdate={fetchStats} />}
      </main>
    </div>
  );
}
