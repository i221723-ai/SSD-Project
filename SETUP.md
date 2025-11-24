# Quick Setup Guide

## Step 1: Backend Setup

1. Open a terminal and navigate to the server directory:
```bash
cd server
```

2. Install dependencies:
```bash
npm install
```

3. Initialize the database (this will create the database and seed sample products):
```bash
npm run init-db
```

4. Start the backend server:
```bash
npm start
```

The backend will run on `http://localhost:5000`

**Database Viewer**: Visit `http://localhost:5000/` to view the SQLite database in your browser.

## Step 2: Frontend Setup

1. Open a **new terminal** (keep the backend running) and navigate to the project root:
```bash
cd ..
```

2. Install frontend dependencies (if not already installed):
```bash
npm install
```

3. Start the React development server:
```bash
npm start
```

The frontend will run on `http://localhost:3000`

## Step 3: Test the Application

1. Open your browser and go to `http://localhost:3000`
2. Browse products (sample products are already seeded)
3. Register a new account or login
4. Add items to cart
5. View the database at `http://localhost:5000/` to see your data

## Troubleshooting

### Backend won't start
- Make sure port 5000 is not in use
- Check that all dependencies are installed: `npm install` in the server directory
- Ensure Node.js is installed (v14 or higher)

### Frontend can't connect to backend
- Make sure the backend is running on port 5000
- Check that CORS is enabled (it should be by default)
- Verify the API URL in `src/utils/api.js` (defaults to `http://localhost:5000/api`)

### Database errors
- Delete `server/database/ecommerce.db` and run `npm run init-db` again
- Make sure the `server/database` directory exists

## Database Viewer Options

You can view the SQLite database using:

1. **Web Viewer** (Recommended): `http://localhost:5000/` when server is running
2. **API Endpoint**: `http://localhost:5000/api/db/view` (returns JSON)
3. **SQLite Browser**: Download from https://sqlitebrowser.org/
4. **VS Code Extension**: Install "SQLite Viewer" extension
5. **Online**: Upload to https://sqliteviewer.app/

## Default Data

The database initialization script seeds 16 sample products across different categories:
- Men's Clothing
- Women's Clothing
- Jewelery
- Electronics

You can add more products using the API endpoint `POST /api/products` or directly through the database.

