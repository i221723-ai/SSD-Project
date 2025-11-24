# E-Commerce Website

A full-stack E-Commerce Website made with React.js and Node.js/Express with SQLite database.

## Features

- **Frontend**: React.js with Redux for state management
- **Backend**: Node.js/Express REST API
- **Database**: SQLite with database viewer
- **Authentication**: JWT-based user authentication
- **Shopping Cart**: Persistent cart with backend sync
- **Orders**: Order management system
- Fully Responsive Design

## Project Structure

```
React_E-Commerce/
├── src/                    # React frontend
│   ├── components/         # React components
│   ├── pages/             # Page components
│   ├── redux/             # Redux store and reducers
│   └── utils/             # API utilities
└── server/                # Backend server
    ├── database/          # SQLite database files
    ├── scripts/           # Database initialization scripts
    └── public/            # Static files (DB viewer)
```

## Setup Instructions

### Prerequisites

- Node.js (v14 or higher)
- npm or yarn

### Backend Setup

1. Navigate to the server directory:
```bash
cd server
```

2. Install backend dependencies:
```bash
npm install
```

3. Initialize the database:
```bash
npm run init-db
```

4. Start the backend server:
```bash
npm start
```

The backend will run on `http://localhost:5000`

**Database Viewer**: Access the SQLite database viewer at `http://localhost:5000/` (or use the API endpoint `http://localhost:5000/api/db/view`)

### Frontend Setup

1. In the root directory, install frontend dependencies:
```bash
npm install
```

2. Create a `.env` file in the root directory (optional):
```env
REACT_APP_API_URL=http://localhost:5000/api
```

3. Start the React development server:
```bash
npm start
```

The frontend will run on `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user

### Products
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get single product
- `GET /api/products/category/:category` - Get products by category

### Cart (Requires Authentication)
- `GET /api/cart` - Get user's cart
- `POST /api/cart` - Add item to cart
- `PUT /api/cart/:id` - Update cart item quantity
- `DELETE /api/cart/:id` - Remove item from cart
- `DELETE /api/cart` - Clear cart

### Orders (Requires Authentication)
- `POST /api/orders` - Create order
- `GET /api/orders` - Get user's orders
- `GET /api/orders/:id` - Get order details

### Database Viewer
- `GET /api/db/view` - View all database tables (JSON format)

## Database

The SQLite database is stored in `server/database/ecommerce.db`. You can view it using:

- **Web Viewer**: `http://localhost:5000/` (when server is running)
- **SQLite Browser**: https://sqlitebrowser.org/
- **VS Code Extension**: SQLite Viewer
- **Online**: https://sqliteviewer.app/
- **API Endpoint**: `http://localhost:5000/api/db/view`

## Tech Stack

### Frontend
* [React](https://reactjs.org/)
* [Redux](https://redux.js.org/)
* [React Router](https://reactrouter.com/)
* [Bootstrap](https://getbootstrap.com/)
* [React Hot Toast](https://react-hot-toast.com/)

### Backend
* [Node.js](https://nodejs.org/)
* [Express](https://expressjs.com/)
* [SQLite3](https://www.sqlite.org/)
* [JWT](https://jwt.io/) for authentication
* [bcryptjs](https://www.npmjs.com/package/bcryptjs) for password hashing

## Contributing

Contributions are always welcome!
Just raise an issue, we will discuss it.

## Feedback

If you have any feedback, please reach out to me [here](https://ssahibsingh.github.io/#contact)


