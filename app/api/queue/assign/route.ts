import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/lib/db';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { staffId } = await request.json();

    if (!staffId) {
      return NextResponse.json({ error: 'Staff ID is required' }, { status: 400 });
    }

    // Get staff
    const staff = await prisma.staff.findUnique({
      where: { id: staffId },
      include: {
        appointments: {
          where: {
            appointmentDate: {
              gte: new Date(new Date().setHours(0, 0, 0, 0)),
              lt: new Date(new Date().setHours(23, 59, 59, 999)),
            },
            status: {
              notIn: ['Cancelled', 'No-Show'],
            },
          },
        },
      },
    });

    if (!staff) {
      return NextResponse.json({ error: 'Staff not found' }, { status: 404 });
    }

    if (staff.availability !== 'Available') {
      return NextResponse.json({ error: 'Staff is not available' }, { status: 400 });
    }

    // Check if staff has capacity
    if (staff.appointments.length >= staff.dailyCapacity) {
      return NextResponse.json(
        { error: `Staff already has ${staff.dailyCapacity} appointments today` },
        { status: 400 }
      );
    }

    // Get queue appointments ordered by time
    const queueAppointments = await prisma.appointment.findMany({
      where: {
        inQueue: true,
        status: 'Scheduled',
      },
      include: {
        service: true,
      },
      orderBy: { appointmentDate: 'asc' },
    });

    // Get all services for conflict checking
    const allServices = await prisma.service.findMany();
    const serviceMap = new Map<string, { id: string; duration: number }>(allServices.map((s: { id: string; duration: number }) => [s.id, s]));

    // Find first eligible appointment
    let assignedAppointment = null;
    for (const appointment of queueAppointments) {
      if (appointment.service.requiredStaffType === staff.serviceType) {
        // Check for conflicts
        const appointmentEnd = new Date(
          appointment.appointmentDate.getTime() + appointment.service.duration * 60000
        );

        const hasConflict = staff.appointments.some((apt: { id: string; serviceId: string; appointmentDate: Date }) => {
          const aptService = serviceMap.get(apt.serviceId);
          if (!aptService) return false;
          const aptEnd = new Date(apt.appointmentDate.getTime() + aptService.duration * 60000);
          return (
            (appointment.appointmentDate >= apt.appointmentDate &&
              appointment.appointmentDate < aptEnd) ||
            (appointmentEnd > apt.appointmentDate && appointmentEnd <= aptEnd) ||
            (appointment.appointmentDate <= apt.appointmentDate && appointmentEnd >= aptEnd)
          );
        });

        if (!hasConflict) {
          assignedAppointment = appointment;
          break;
        }
      }
    }

    if (!assignedAppointment) {
      return NextResponse.json(
        { error: 'No eligible appointments in queue for this staff member' },
        { status: 404 }
      );
    }

    // Assign appointment
    const updated = await prisma.appointment.update({
      where: { id: assignedAppointment.id },
      data: {
        staffId: staffId,
        inQueue: false,
        queuePosition: null,
      },
      include: {
        service: true,
        staff: true,
      },
    });

    // Update queue positions for remaining queue items
    const remainingQueue = await prisma.appointment.findMany({
      where: {
        inQueue: true,
        status: 'Scheduled',
        id: { not: assignedAppointment.id },
      },
      orderBy: { appointmentDate: 'asc' },
    });

    for (let i = 0; i < remainingQueue.length; i++) {
      await prisma.appointment.update({
        where: { id: remainingQueue[i].id },
        data: { queuePosition: i + 1 },
      });
    }

    // Log activity
    await prisma.activityLog.create({
      data: {
        action: `Appointment for "${assignedAppointment.customerName}" auto-assigned to ${staff.name}`,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
