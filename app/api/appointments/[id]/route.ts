import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/app/api/auth/[...nextauth]/route';
import { prisma } from '@/lib/db';
import { z } from 'zod';
import { addMinutes, isWithinInterval } from 'date-fns';

const appointmentSchema = z.object({
  customerName: z.string().min(1).optional(),
  serviceId: z.string().optional(),
  staffId: z.string().optional().nullable(),
  appointmentDate: z.string().transform((str) => new Date(str)).optional(),
  status: z.enum(['Scheduled', 'Completed', 'Cancelled', 'No-Show']).optional(),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const updateData = appointmentSchema.parse(body);

    // Get existing appointment
    const existingAppointment = await prisma.appointment.findUnique({
      where: { id },
      include: { service: true, staff: true },
    });

    if (!existingAppointment) {
      return NextResponse.json({ error: 'Appointment not found' }, { status: 404 });
    }

    // If staff or time is being changed, check for conflicts
    if (updateData.staffId !== undefined || updateData.appointmentDate) {
      const staffId = updateData.staffId ?? existingAppointment.staffId;
      const appointmentDate = updateData.appointmentDate ?? existingAppointment.appointmentDate;
      const serviceId = updateData.serviceId ?? existingAppointment.serviceId;

      if (staffId) {
        const service = await prisma.service.findUnique({
          where: { id: serviceId },
        });

        if (!service) {
          return NextResponse.json({ error: 'Service not found' }, { status: 404 });
        }

        const staff = await prisma.staff.findUnique({
          where: { id: staffId },
          include: {
            appointments: {
              where: {
                id: { not: id }, // Exclude current appointment
                appointmentDate: {
                  gte: new Date(appointmentDate.getFullYear(), appointmentDate.getMonth(), appointmentDate.getDate()),
                  lt: new Date(appointmentDate.getFullYear(), appointmentDate.getMonth(), appointmentDate.getDate() + 1),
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

        // Get all services for conflict checking
        const allServices = await prisma.service.findMany();
        const serviceMap = new Map<string, { id: string; duration: number }>(allServices.map((s: { id: string; duration: number }) => [s.id, s]));

        // Check for time conflicts
        const appointmentEnd = addMinutes(appointmentDate, service.duration);
        const hasConflict = staff.appointments.some((apt: { id: string; serviceId: string; appointmentDate: Date }) => {
          const aptService = serviceMap.get(apt.serviceId);
          if (!aptService) return false;
          const aptEnd = addMinutes(apt.appointmentDate, aptService.duration);
          return (
            isWithinInterval(appointmentDate, {
              start: apt.appointmentDate,
              end: aptEnd,
            }) ||
            isWithinInterval(appointmentEnd, {
              start: apt.appointmentDate,
              end: aptEnd,
            }) ||
            isWithinInterval(apt.appointmentDate, {
              start: appointmentDate,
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
      }
    }

    const appointment = await prisma.appointment.update({
      where: { id },
      data: updateData,
      include: {
        service: true,
        staff: true,
      },
    });

    // Log activity if status changed
    if (updateData.status && updateData.status !== existingAppointment.status) {
      await prisma.activityLog.create({
        data: {
          action: `Appointment for "${appointment.customerName}" status changed to ${updateData.status}`,
        },
      });
    }

    return NextResponse.json(appointment);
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

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const appointment = await prisma.appointment.findUnique({
      where: { id },
    });

    if (appointment) {
      await prisma.appointment.delete({
        where: { id },
      });

      await prisma.activityLog.create({
        data: {
          action: `Appointment for "${appointment.customerName}" cancelled`,
        },
      });
    }

    return NextResponse.json({ message: 'Appointment deleted successfully' });
  } catch (error) {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
