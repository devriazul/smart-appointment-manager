import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/lib/db';
import { z } from 'zod';
import { addMinutes, isWithinInterval, parseISO } from 'date-fns';

const appointmentSchema = z.object({
  customerName: z.string().min(1),
  serviceId: z.string(),
  staffId: z.string().optional(),
  appointmentDate: z.string().transform((str) => new Date(str)),
  status: z.enum(['Scheduled', 'Completed', 'Cancelled', 'No-Show']).default('Scheduled'),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const date = searchParams.get('date');
    const staffId = searchParams.get('staffId');

    const where: any = {};
    if (date) {
      const startOfDay = new Date(date);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(date);
      endOfDay.setHours(23, 59, 59, 999);
      where.appointmentDate = {
        gte: startOfDay,
        lte: endOfDay,
      };
    }
    if (staffId) {
      where.staffId = staffId;
    }

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        service: true,
        staff: true,
      },
      orderBy: { appointmentDate: 'asc' },
    });

    return NextResponse.json(appointments);
  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const data = appointmentSchema.parse(body);

    // Get service to check required staff type
    const service = await prisma.service.findUnique({
      where: { id: data.serviceId },
    });

    if (!service) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }

    let staffId: string | null = data.staffId || null;
    let inQueue = false;
    let queuePosition: number | null = null;

    // If staff is provided, check for conflicts and capacity
    if (staffId) {
      const staff = await prisma.staff.findUnique({
        where: { id: staffId },
        include: {
          appointments: {
            where: {
              appointmentDate: {
                gte: new Date(data.appointmentDate.getFullYear(), data.appointmentDate.getMonth(), data.appointmentDate.getDate()),
                lt: new Date(data.appointmentDate.getFullYear(), data.appointmentDate.getMonth(), data.appointmentDate.getDate() + 1),
              },
              status: {
                not: 'Cancelled',
              },
            },
          },
        },
      });

      if (!staff) {
        return NextResponse.json({ error: 'Staff not found' }, { status: 404 });
      }

      if (staff.serviceType !== service.requiredStaffType) {
        return NextResponse.json(
          { error: 'Staff service type does not match required service type' },
          { status: 400 }
        );
      }

      if (staff.availability !== 'Available') {
        return NextResponse.json(
          { error: 'Staff is not available' },
          { status: 400 }
        );
      }

      // Get all services for conflict checking
      const allServices = await prisma.service.findMany();
      const serviceMap = new Map<string, { id: string; duration: number }>(allServices.map((s: { id: string; duration: number }) => [s.id, s]));

      // Check for time conflicts
      const appointmentEnd = addMinutes(data.appointmentDate, service.duration);
      const hasConflict = staff.appointments.some((apt: { id: string; serviceId: string; appointmentDate: Date }) => {
        const aptService = serviceMap.get(apt.serviceId);
        if (!aptService) return false;
        const aptEnd = addMinutes(apt.appointmentDate, aptService.duration);
        return (
          isWithinInterval(data.appointmentDate, {
            start: apt.appointmentDate,
            end: aptEnd,
          }) ||
          isWithinInterval(appointmentEnd, {
            start: apt.appointmentDate,
            end: aptEnd,
          }) ||
          isWithinInterval(apt.appointmentDate, {
            start: data.appointmentDate,
            end: appointmentEnd,
          })
        );
      });

      if (hasConflict) {
        return NextResponse.json(
          { error: 'This staff member already has an appointment at this time' },
          { status: 400 }
        );
      }

      // Check capacity
      const todayAppointments = staff.appointments.filter(
        (apt: { status: string }) => apt.status !== 'Cancelled' && apt.status !== 'No-Show'
      );

      if (todayAppointments.length >= staff.dailyCapacity) {
        // Put in queue
        inQueue = true;
        staffId = null;
      }
    } else {
      // No staff provided, put in queue
      inQueue = true;
    }

    // If in queue, calculate position
    if (inQueue) {
      const queueAppointments = await prisma.appointment.findMany({
        where: {
          inQueue: true,
          status: 'Scheduled',
        },
        orderBy: { appointmentDate: 'asc' },
      });
      queuePosition = queueAppointments.length + 1;
    }

    const appointment = await prisma.appointment.create({
      data: {
        ...data,
        staffId: staffId || null,
        inQueue,
        queuePosition,
      },
      include: {
        service: true,
        staff: true,
      },
    });

    // Log activity
    if (inQueue) {
      await prisma.activityLog.create({
        data: {
          action: `Appointment for "${data.customerName}" added to waiting queue (Position ${queuePosition})`,
        },
      });
    } else if (staffId) {
      await prisma.activityLog.create({
        data: {
          action: `Appointment for "${data.customerName}" assigned to ${appointment.staff?.name || 'staff'}`,
        },
      });
    }

    return NextResponse.json(appointment, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid input', details: error.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
