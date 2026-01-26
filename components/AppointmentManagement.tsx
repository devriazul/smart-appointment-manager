'use client';

import { useEffect, useState } from 'react';
import { format } from 'date-fns';

interface Appointment {
  id: string;
  customerName: string;
  service: { id: string; name: string; duration: number; requiredStaffType: string };
  staff: { id: string; name: string; serviceType: string } | null;
  appointmentDate: string;
  status: 'Scheduled' | 'Completed' | 'Cancelled' | 'No-Show';
  inQueue: boolean;
}

interface Staff {
  id: string;
  name: string;
  serviceType: string;
  dailyCapacity: number;
  availability: string;
}

interface Service {
  id: string;
  name: string;
  duration: number;
  requiredStaffType: string;
}

export default function AppointmentManagement({ onUpdate }: { onUpdate?: () => void }) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedStaff, setSelectedStaff] = useState<string>('');
  const [formData, setFormData] = useState({
    customerName: '',
    serviceId: '',
    staffId: '',
    appointmentDate: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    status: 'Scheduled' as 'Scheduled' | 'Completed' | 'Cancelled' | 'No-Show',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    fetchData();
  }, [selectedDate, selectedStaff]);

  const fetchData = async () => {
    try {
      const [appointmentsRes, staffRes, servicesRes] = await Promise.all([
        fetch(`/api/appointments?date=${selectedDate}${selectedStaff ? `&staffId=${selectedStaff}` : ''}`),
        fetch('/api/staff'),
        fetch('/api/services'),
      ]);

      const appointmentsData = await appointmentsRes.json();
      const staffData = await staffRes.json();
      const servicesData = await servicesRes.json();

      setAppointments(appointmentsData.filter((apt: Appointment) => !apt.inQueue));
      setStaff(staffData);
      setServices(servicesData);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const url = editing ? `/api/appointments/${editing.id}` : '/api/appointments';
      const method = editing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          staffId: formData.staffId || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || 'Error saving appointment');
        return;
      }

      fetchData();
      if (onUpdate) onUpdate();
      setShowForm(false);
      setEditing(null);
      setFormData({
        customerName: '',
        serviceId: '',
        staffId: '',
        appointmentDate: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
        status: 'Scheduled',
      });
    } catch (error) {
      console.error('Error saving appointment:', error);
      setError('An error occurred. Please try again.');
    }
  };

  const handleEdit = (apt: Appointment) => {
    setEditing(apt);
    setFormData({
      customerName: apt.customerName,
      serviceId: apt.service.id,
      staffId: apt.staff?.id || '',
      appointmentDate: format(new Date(apt.appointmentDate), "yyyy-MM-dd'T'HH:mm"),
      status: apt.status,
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      await fetch(`/api/appointments/${id}`, { method: 'DELETE' });
      fetchData();
      if (onUpdate) onUpdate();
    } catch (error) {
      console.error('Error deleting appointment:', error);
      alert('Error deleting appointment');
    }
  };

  const getEligibleStaff = (serviceId: string) => {
    const service = services.find((s) => s.id === serviceId);
    if (!service) return [];

    const today = new Date(selectedDate);
    const eligibleStaff = staff.filter(
      (s) => s.serviceType === service.requiredStaffType && s.availability === 'Available'
    );

    return eligibleStaff.map((s) => {
      const todayCount = appointments.filter(
        (apt) => apt.staff?.id === s.id && apt.status !== 'Cancelled' && apt.status !== 'No-Show'
      ).length;
      return {
        ...s,
        todayCount,
        display: `${s.name} (${todayCount} / ${s.dailyCapacity} appointments today)`,
      };
    });
  };

  if (loading) return <div className="text-center py-12">Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Appointment Management</h2>
        <button
          onClick={() => {
            setShowForm(true);
            setEditing(null);
            setFormData({
              customerName: '',
              serviceId: '',
              staffId: '',
              appointmentDate: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
              status: 'Scheduled',
            });
          }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
        >
          Create Appointment
        </button>
      </div>

      <div className="bg-white shadow rounded-lg p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Filter by Date
            </label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Filter by Staff
            </label>
            <select
              value={selectedStaff}
              onChange={(e) => setSelectedStaff(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">All Staff</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {showForm && (
        <div className="bg-white shadow rounded-lg p-6 mb-6">
          <h3 className="text-lg font-medium mb-4">
            {editing ? 'Edit Appointment' : 'Create New Appointment'}
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Customer Name
              </label>
              <input
                type="text"
                value={formData.customerName}
                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Service
              </label>
              <select
                value={formData.serviceId}
                onChange={(e) => {
                  setFormData({ ...formData, serviceId: e.target.value, staffId: '' });
                }}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Select a service</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.duration} min)
                  </option>
                ))}
              </select>
            </div>
            {formData.serviceId && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Assign Staff
                </label>
                <select
                  value={formData.staffId}
                  onChange={(e) => setFormData({ ...formData, staffId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">Auto-assign (or queue if full)</option>
                  {getEligibleStaff(formData.serviceId).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.display}
                      {s.todayCount >= s.dailyCapacity && ' ⚠️ Full'}
                    </option>
                  ))}
                </select>
                {getEligibleStaff(formData.serviceId).length === 0 && (
                  <p className="text-sm text-yellow-600 mt-1">
                    No available staff for this service type. Appointment will be queued.
                  </p>
                )}
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Date & Time
              </label>
              <input
                type="datetime-local"
                value={formData.appointmentDate}
                onChange={(e) => setFormData({ ...formData, appointmentDate: e.target.value })}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            {editing && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="Scheduled">Scheduled</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="No-Show">No-Show</option>
                </select>
              </div>
            )}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                {error}
              </div>
            )}
            <div className="flex gap-2">
              <button
                type="submit"
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700"
              >
                {editing ? 'Update' : 'Create'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                  setError('');
                }}
                className="bg-gray-200 text-gray-800 px-4 py-2 rounded-lg hover:bg-gray-300"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white shadow rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Customer
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Service
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Staff
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date & Time
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {appointments.map((apt) => (
              <tr key={apt.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  {apt.customerName}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {apt.service.name}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {apt.staff?.name || 'Unassigned'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {format(new Date(apt.appointmentDate), 'MMM dd, yyyy HH:mm')}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      apt.status === 'Completed'
                        ? 'bg-green-100 text-green-800'
                        : apt.status === 'Cancelled'
                        ? 'bg-red-100 text-red-800'
                        : apt.status === 'No-Show'
                        ? 'bg-gray-100 text-gray-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    {apt.status}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <button
                    onClick={() => handleEdit(apt)}
                    className="text-indigo-600 hover:text-indigo-900 mr-4"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(apt.id)}
                    className="text-red-600 hover:text-red-900"
                  >
                    Cancel
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {appointments.length === 0 && (
          <div className="text-center py-12 text-gray-500">No appointments found</div>
        )}
      </div>
    </div>
  );
}
