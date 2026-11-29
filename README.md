
# Smart Condo — Apartment & Residential Management System

Smart Condo is a full-stack web application designed to simplify apartment and residential complex management by bringing essential operations together in one centralized platform.

The system provides digital solutions for financial management, payment tracking, resident communication, maintenance requests, and online voting, with role-based access control to ensure secure and organized management.

## Overview

Managing residential buildings through manual records and disconnected communication channels can make financial tracking and administrative processes difficult.

Smart Condo aims to solve these problems by providing a centralized platform where administrators, managers, and residents can access the features relevant to their roles.

## Key Features

- **Role-Based Access Control (RBAC):** Provides different permissions for ADMIN, MANAGER, and TENANT roles. Access restrictions are enforced through backend authorization and frontend role-based interfaces.
- **Dues & Payment Management:** Allows residents to track their payments and administrators to review and manage payment records.
- **Payment Approval Workflow:** Supports a payment status lifecycle, including PENDING, IN_REVIEW, and approved or rejected states.
- **Resident Voting System:** Enables residents to participate in polls and prevents duplicate votes for the same poll.
- **Financial Analytics:** Displays financial summaries and payment trends through interactive charts.
- **Announcements:** Provides a centralized space for sharing important updates with residents.
- **Maintenance Requests:** Allows residents to submit maintenance requests and follow their progress.
- **Responsive Interface:** Offers an organized user experience across different screen sizes.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, JavaScript, CSS, Bootstrap |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| ORM | Prisma ORM |
| Authentication | JWT, bcrypt |
| API | RESTful API |
| Tools | Git, GitHub, Postman, VS Code |

## System Architecture

Smart Condo follows a three-tier architecture:

1. **Presentation Layer:** React.js provides the user interface and communicates with the backend through HTTP requests.
2. **Application Layer:** Node.js and Express.js handle API requests, authentication, authorization, and business logic.
3. **Data Layer:** PostgreSQL stores application data, while Prisma ORM manages database operations and schema definitions.

## Project Structure

```text
smart-condo/
│
├── smart-condo-frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── ...
│
├── smart-condo-backend/
│   ├── prisma/
│   ├── src/
│   ├── package.json
│   └── ...
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

Make sure you have the following installed:

- Node.js (v18 or later recommended)
- npm
- PostgreSQL
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/elifbuseh/smart-condo.git
cd smart-condo
```

### 2. Configure Environment Variables

Create a `.env` file in the backend directory.

Example:

```env
DATABASE_URL="postgresql://<user>:<password>@localhost:5432/<database_name>?schema=public"
JWT_SECRET="your_jwt_secret"
PORT=5000
```

Replace the placeholder values with your own PostgreSQL credentials and application settings.

**Important:** Never commit your actual `.env` file or sensitive credentials to GitHub.

### 3. Set Up the Backend

```bash
cd smart-condo-backend
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

The backend API runs at:

```text
http://localhost:5000
```

### 4. Set Up the Frontend

Open a new terminal:

```bash
cd smart-condo-frontend
npm install
npm run dev
```

The frontend development server will display its local URL in the terminal.

## Engineering Highlights

- **Secure Authorization:** Implemented role-based access control to protect endpoints and restrict administrative operations.
- **Authentication:** Used JWT-based authentication and bcrypt password hashing.
- **Database Management:** Designed relational database models and managed database operations with Prisma ORM.
- **Payment Workflow:** Implemented payment status management to support payment review and approval processes.
- **Voting Integrity:** Added duplicate-vote prevention to maintain reliable poll results.
- **Financial Visualization:** Integrated chart components to present financial information in an understandable format.
- **REST API Design:** Separated frontend and backend responsibilities through RESTful API endpoints.

## Future Improvements

- Online payment gateway integration.
- Real-time notifications.
- Advanced financial reporting.
- Mobile application support.
- Automated testing and expanded test coverage.


  
## Screenshots

### Login Page
![Login Page](screenshots/Ekran%20görüntüsü%202026-11-29%20203453.png)

### Admin Dashboard
![Admin Dashboard](screenshots/IMG-20260601-WA0010.jpg)

### Financial Management
![Financial Management](screenshots/IMG-20260601-WA0013.jpg)

![Financial Overview](screenshots/IMG-20260601-WA0016.jpg)

### Voting Management
![Voting Management](screenshots/IMG-20260601-WA0009.jpg)

### Maintenance Management
![Maintenance Management](screenshots/IMG-20260601-WA0011.jpg)

### Meeting Management
![Meeting Management](screenshots/IMG-20260601-WA0014.jpg)

### Resident Management
![Resident Management](screenshots/IMG-20260601-WA0015.jpg)

### Admin Settings
![Admin Settings](screenshots/IMG-20260601-WA0012.jpg)


## Author

**Elif Buse Holozlu**

Junior Full-Stack Developer

- GitHub: [@elifbuseh](https://github.com/elifbuseh)
