# E-Commerce Backend Server

Backend server for the React E-Commerce application using Express.js and SQLite.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Initialize the database:
```bash
npm run init-db
```

3. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user

### Products
- `GET /api/products` - Get all products (optional query: `?category=electronics`)
- `GET /api/products/:id` - Get single product
- `GET /api/products/category/:category` - Get products by category
- `POST /api/products` - Create product (for seeding)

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

The SQLite database is stored in `database/ecommerce.db`. You can view it using:
- SQLite Browser: https://sqlitebrowser.org/
- VS Code Extension: SQLite Viewer
- Online: https://sqliteviewer.app/

Or use the API endpoint: `http://localhost:5000/api/db/view`

## Environment Variables

Create a `.env` file (optional):
```
PORT=5000
JWT_SECRET=your-secret-key-change-in-production
```

## Authentication

The API uses JWT tokens for authentication. Include the token in the Authorization header:
```
Authorization: Bearer <your-token>
```

