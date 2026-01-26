# Smart Appointment & Queue Manager

A comprehensive web application to manage service appointments, staff availability, and customer queues with conflict handling.

## Features

- ✅ User Authentication (Login/Signup with demo user)
- ✅ Staff Management (Create, edit, delete staff with capacity and availability)
- ✅ Service Management (Define services with duration and required staff type)
- ✅ Appointment Management (Create, edit, cancel appointments with conflict detection)
- ✅ Smart Assignment Rules (Automatic staff assignment with capacity checking)
- ✅ Waiting Queue System (Auto-assignment when staff becomes available)
- ✅ Conflict Detection (Prevents double-booking)
- ✅ Dashboard (Statistics and staff load summary)
- ✅ Activity Log (Track important actions)

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Set up the database:
```bash
npx prisma migrate dev
npx prisma generate
```

3. Create a demo user (optional - you can also sign up):
```bash
npm run seed
```

Or manually sign up at `/signup` with:
- Email: `demo@example.com`
- Password: `demo123`

4. Run the development server:
```bash
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Demo User

- **Email**: demo@example.com
- **Password**: demo123

You can use the "Demo User Login" button on the login page, or sign up with a new account.

## Technology Stack

- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: SQLite with Prisma ORM
- **Authentication**: NextAuth.js v5
- **Form Validation**: Zod, React Hook Form

## Project Structure

```
├── app/
│   ├── api/              # API routes
│   ├── dashboard/        # Dashboard page
│   ├── login/            # Login page
│   └── signup/           # Signup page
├── components/           # React components
├── lib/                  # Utilities (db, auth)
├── prisma/              # Database schema and migrations
└── scripts/              # Seed scripts
```

## Key Features Explained

### Appointment Assignment Rules
- Shows eligible staff with current appointment count (e.g., "Farhan (3 / 5 appointments today)")
- Warns if staff exceeds daily capacity
- Automatically queues appointments if no staff is available

### Waiting Queue
- Appointments without assigned staff go into a waiting queue
- Ordered by appointment time
- Shows queue position (1st, 2nd, 3rd...)
- "Assign From Queue" button auto-assigns earliest eligible appointment

### Conflict Detection
- Detects time overlaps for the same staff member
- Shows clear error message: "This staff member already has an appointment at this time"
- Prevents double-booking

### Dashboard
- Total appointments today
- Completed vs Pending counts
- Waiting queue count
- Staff load summary with status indicators (OK, Booked, Over)

## Deployment

The project is ready for deployment on platforms like Vercel, Netlify, or any Node.js hosting service.

For production:
1. Update `DATABASE_URL` in your environment variables
2. Run `npm run build`
3. Deploy the built application

## License

MIT
# smart-appointment-manager
