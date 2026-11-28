# RepWise - Workout Tracker & Training Analytics Platform

RepWise is a full-stack MERN workout tracker designed to reduce logging friction and help athletes apply progressive overload using structured training volume and RPE (Rate of Perceived Exertion) analytics.

---

## Key Features

- **OTP Email Verification & Account Recovery**:
  - 6-digit numeric OTP verification using Nodemailer SMTP locally (with optional HTTPS webhook relay support for restricted cloud hosts), SHA-256 token hashing, automatic MongoDB TTL expiry, resend cooldowns, and brute-force attempt limits.
  - Complete forgot-password and OTP-verified password reset flow.
- **Session & API Security**:
  - Short-lived JWT access tokens paired with `httpOnly` refresh cookies and silent Axios token refresh interceptors.
  - Joi request validation, Helmet security headers, CORS protection, and centralized JSON error handling.
- **Workout & Exercise Management**:
  - Pre-seeded default exercise library spanning 9 muscle and training categories alongside user-scoped custom exercise creation and deletion.
  - Full workout CRUD (`Create`, `Read`, `Update`, `Delete`) with session date tracking, set-by-set weight/reps/RPE entry, and live session volume summaries.
- **Training Analytics Dashboard**:
  - Weekly training load bar chart, multi-session volume trend SVG chart, exercise category breakdown chart, active day streak tracking, workout search filtering, and light/dark mode support.

---

## Technology Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, Axios, React Router v7, Lucide Icons
- **Backend**: Node.js, Express 5, MongoDB (Mongoose), Nodemailer, Joi, JSON Web Tokens, Bcrypt, Helmet, CORS
- **Deployment**: Multi-stage Alpine Docker build serving the compiled React SPA directly from Express

---

## Local Development Setup

### 1. Prerequisites
Ensure you have Node.js (v20+) and MongoDB running locally (or a MongoDB Atlas connection string).

### 2. Backend Setup
Create `backend/.env` using `.example.env` as a template. For Gmail SMTP on localhost, set `EMAIL_PASS` to a 16-character Google **App Password** (under Google Account -> Security -> 2-Step Verification -> App passwords):

```env
NODE_ENV=development
PORT=3000
MONGO_URI=mongodb://127.0.0.1:27017/repwise
JWT_SECRETS=your_random_jwt_secret
CLIENT_URL=http://localhost:5173
BACKEND_URL=http://localhost:3000

EMAIL_PROVIDER=nodemailer
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_SECURE=false
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_16_char_app_password
EMAIL_FROM=your_gmail@gmail.com
EMAIL_FROM_NAME=RepWise
OTP_EXPIRES_MINUTES=10
OTP_RESEND_COOLDOWN_SECONDS=60
OTP_MAX_ATTEMPTS=5
```

Install dependencies and run the backend:

```bash
cd backend
npm install
npm run dev
```

### 3. Frontend Setup
Open a second terminal, install dependencies, and start the Vite development server:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Docker Deployment

Build and run the unified container from the repository root:

```bash
docker build -t repwise .
docker run -p 3000:3000 --env-file backend/.env repwise
```
