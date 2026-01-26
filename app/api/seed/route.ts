import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import bcrypt from 'bcryptjs';

export async function POST() {
  try {
    // Create demo user
    const hashedPassword = await bcrypt.hash('demo123', 10);
    
    const demoUser = await prisma.user.upsert({
      where: { email: 'demo@example.com' },
      update: {},
      create: {
        email: 'demo@example.com',
        password: hashedPassword,
        name: 'Demo User',
      },
    });

    // Create sample staff
    const staff1 = await prisma.staff.upsert({
      where: { id: 'staff-1' },
      update: {},
      create: {
        id: 'staff-1',
        name: 'Riya',
        serviceType: 'Doctor',
        dailyCapacity: 5,
        availability: 'Available',
      },
    });

    const staff2 = await prisma.staff.upsert({
      where: { id: 'staff-2' },
      update: {},
      create: {
        id: 'staff-2',
        name: 'Farhan',
        serviceType: 'Consultant',
        dailyCapacity: 5,
        availability: 'Available',
      },
    });

    // Create sample services
    const service1 = await prisma.service.upsert({
      where: { id: 'service-1' },
      update: {},
      create: {
        id: 'service-1',
        name: 'Consultation',
        duration: 30,
        requiredStaffType: 'Doctor',
      },
    });

    const service2 = await prisma.service.upsert({
      where: { id: 'service-2' },
      update: {},
      create: {
        id: 'service-2',
        name: 'Check-up',
        duration: 15,
        requiredStaffType: 'Doctor',
      },
    });

    const service3 = await prisma.service.upsert({
      where: { id: 'service-3' },
      update: {},
      create: {
        id: 'service-3',
        name: 'Advisory Session',
        duration: 60,
        requiredStaffType: 'Consultant',
      },
    });

    return NextResponse.json({
      message: 'Demo data seeded successfully',
      user: demoUser.email,
      staff: [staff1.name, staff2.name],
      services: [service1.name, service2.name, service3.name],
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Error seeding data', details: error.message },
      { status: 500 }
    );
  }
}
