TaskFlow — Team Task Manager
==============================

A full-stack web application for managing team projects and tasks with role-based access control.

LIVE URL: https://taskflow-production.up.railway.app (replace after deployment)
GITHUB:   https://github.com/yourusername/taskflow


FEATURES
--------
- Authentication (Signup / Login with JWT)
- Role-based access: Global Admin + Project-level Admin/Member
- Project management (create, archive, delete)
- Team management (invite members by email, assign roles)
- Task management (create, assign, update status & priority, due dates)
- Kanban board view (To Do / In Progress / Review / Done)
- Task comments
- Dashboard with stats, active tasks, overdue alerts
- Admin panel for user management


TECH STACK
----------
Frontend:  React 18, React Router v6, Axios, Vite, Lucide Icons
Backend:   Node.js, Express 4, better-sqlite3
Database:  SQLite (via better-sqlite3 — zero-config, file-based)
Auth:      JWT (jsonwebtoken) + bcryptjs
Hosting:   Railway


PROJECT STRUCTURE
-----------------
taskflow/
├── server/              Express API
│   ├── index.js         App entry point
│   ├── db.js            SQLite schema & connection
│   ├── middleware.js     Auth & role guards
│   └── routes/
│       ├── auth.js      POST /login, /signup, GET /me
│       ├── projects.js  CRUD + member management
│       ├── tasks.js     CRUD + comments
│       └── misc.js      Dashboard, user search, admin
├── client/              React SPA
│   ├── src/
│   │   ├── pages/       Dashboard, Projects, ProjectDetail, Login, Signup, Users
│   │   ├── components/  Layout (sidebar)
│   │   ├── context/     AuthContext (user state + auth actions)
│   │   └── api.js       Axios instance with auth interceptor
│   └── index.html
├── nixpacks.toml        Railway build config
├── railway.toml         Railway deploy config
└── README.txt


API ENDPOINTS
-------------
Auth:
  POST /api/auth/signup       { name, email, password, role }
  POST /api/auth/login        { email, password }
  GET  /api/auth/me

Projects:
  GET    /api/projects
  POST   /api/projects
  GET    /api/projects/:id
  PUT    /api/projects/:id
  DELETE /api/projects/:id
  POST   /api/projects/:id/members        { email, role }
  DELETE /api/projects/:id/members/:uid

Tasks:
  GET    /api/projects/:pid/tasks         ?status=&priority=&assignee_id=
  POST   /api/projects/:pid/tasks
  GET    /api/projects/:pid/tasks/:tid
  PUT    /api/projects/:pid/tasks/:tid
  DELETE /api/projects/:pid/tasks/:tid
  POST   /api/projects/:pid/tasks/:tid/comments  { content }

Admin:
  GET    /api/users                       (admin only)
  PUT    /api/users/:id/role              { role }  (admin only)
  GET    /api/users/search?q=             (members)
  GET    /api/dashboard


ROLE PERMISSIONS
----------------
Global Admin:
  - Full access to all projects, tasks, users
  - Can change user roles from /users page

Project Admin:
  - Can invite/remove members
  - Can edit/delete any task in the project
  - Can update project settings

Project Member:
  - Can create tasks
  - Can update status of tasks assigned to them or created by them
  - Can comment on any task


LOCAL SETUP
-----------
Prerequisites: Node.js 18+

1. Clone the repository:
   git clone https://github.com/yourusername/taskflow
   cd taskflow

2. Install dependencies:
   npm install
   npm install --prefix server
   npm install --prefix client

3. Start development (both servers):
   npm run dev

   OR start separately:
   cd server && npm run dev       # API on :5000
   cd client && npm run dev       # UI on :5173 (proxies /api to :5000)

4. Open http://localhost:5173


DEPLOY TO RAILWAY
-----------------
1. Push code to GitHub

2. Go to railway.app → New Project → Deploy from GitHub Repo

3. Select your repository

4. Add environment variables in Railway dashboard:
   JWT_SECRET=<generate a random 32+ char string>
   NODE_ENV=production
   DB_PATH=/app/data/taskflow.db

5. Add a Volume in Railway:
   Mount path: /app/data
   (This persists the SQLite database across deploys)

6. Railway auto-detects nixpacks.toml and deploys

7. Your app is live at the Railway-provided URL!


ENVIRONMENT VARIABLES
---------------------
Variable      Required  Default                Description
JWT_SECRET    Yes       taskflow-secret-...    JWT signing key (change in prod!)
NODE_ENV      Yes       development            Set to 'production' on Railway
PORT          Auto      5000                   Set by Railway automatically
DB_PATH       No        ./taskflow.db          Path to SQLite file


DATABASE
--------
SQLite is used for zero-config deployment. Schema is created automatically on first run.
Tables: users, projects, project_members, tasks, task_comments

For production on Railway, mount a Volume at /app/data and set DB_PATH=/app/data/taskflow.db
to persist data across deployments.


LICENSE
-------
MIT — free to use and modify.
