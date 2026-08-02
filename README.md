# Starbound

Starbound is a full-stack eCommerce platform built with a Next.js frontend and a Django REST Framework backend. The project is structured as a modern monorepo: the frontend handles the UI and client-side state, while the backend exposes REST APIs for authentication, profiles, content, orders, chat, and user settings.

## Stack

- Frontend: Next.js, React, TypeScript, Tailwind CSS
- Backend: Django, Django REST Framework, JWT authentication
- Database: PostgreSQL by default
- Deployment: Git Bash or WSL deployment script for Hostinger VPS targets

## Repository Layout

```plaintext
starbound/
├── backend/        Django project, apps, scripts, and API logic
├── frontend/       Next.js app, components, services, and styles
├── config/         Environment templates and deployment configs
├── docs/           Implementation and deployment docs
├── deploy.sh       Hostinger deployment script
└── dev.ps1         Local Windows development helper
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Python 3.11+ and pip
- PostgreSQL available locally or through your deployment target

### Install

1. Install frontend dependencies:

   ```bash
   cd frontend
   npm install
   ```

2. Install backend dependencies:

   ```bash
   cd backend
   python -m venv venv
   .\venv\Scripts\activate
   pip install -r requirements.txt
   ```

3. Configure environment files:

   - `backend/.env` for Django settings, database credentials, and email configuration
   - `frontend/.env.local` for public API and storage variables

4. Run migrations and start the backend:

   ```bash
   cd backend
   .\venv\Scripts\activate
   python manage.py migrate
   python manage.py runserver
   ```

5. Start the frontend:

   ```bash
   cd frontend
   npm run dev
   ```

The frontend runs on `http://localhost:3000` and the backend runs on `http://localhost:8000` by default.

## Useful Scripts

- Frontend development: `cd frontend && npm run dev`
- Frontend build: `cd frontend && npm run build`
- Frontend lint: `cd frontend && npm run lint`
- Backend development: `cd backend && python manage.py runserver`
- Hostinger deployment: `bash deploy.sh`

## Documentation

- [Hostinger deployment guide](docs/hostinger-deployment.md)
- [User settings implementation guide](docs/user-settings-implementation.md)
- [Documentation index](docs/README.md)

## Contributing

Contributions are welcome. Keep changes focused, add tests when practical, and make sure frontend and backend commands still run cleanly before opening a pull request.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
