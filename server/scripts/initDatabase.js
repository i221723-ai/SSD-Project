const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, '..', 'database', 'ecommerce.db');
const dbDir = path.dirname(dbPath);

// Create database directory if it doesn't exist
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  } else {
    console.log('Connected to SQLite database');
  }
});

// Initialize tables
db.serialize(() => {
  // Users table
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Products table
  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    price REAL NOT NULL,
    description TEXT,
    category TEXT,
    image TEXT,
    rating_rate REAL DEFAULT 0,
    rating_count INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // Cart table
  db.run(`CREATE TABLE IF NOT EXISTS cart (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    product_id INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  )`);

  // Orders table
  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    total_amount REAL NOT NULL,
    shipping_address TEXT,
    payment_method TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // Order items table
  db.run(`CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  )`);

  console.log('Database tables created successfully');

  // Seed sample products
  const sampleProducts = [
    {
      title: 'Fjallraven - Foldsack No. 1 Backpack',
      price: 109.95,
      description: 'Your perfect pack for everyday use and walks in the forest.',
      category: "men's clothing",
      image: 'https://fakestoreapi.com/img/81fPKd-2AYL._AC_SL1500_.jpg',
      rating_rate: 3.9,
      rating_count: 120
    },
    {
      title: 'Mens Casual Premium Slim Fit T-Shirts',
      price: 22.3,
      description: 'Slim-fitting style, contrast raglan long sleeve.',
      category: "men's clothing",
      image: 'https://fakestoreapi.com/img/71-3HjGNDUL._AC_SY879._SX._UX._SY._UY_.jpg',
      rating_rate: 4.1,
      rating_count: 259
    },
    {
      title: 'Mens Cotton Jacket',
      price: 55.99,
      description: 'Great outerwear jackets for Spring/Autumn/Winter.',
      category: "men's clothing",
      image: 'https://fakestoreapi.com/img/71li-ujtlUL._AC_UX679_.jpg',
      rating_rate: 4.7,
      rating_count: 500
    },
    {
      title: 'Mens Casual Slim Fit',
      price: 15.99,
      description: 'The color could be slightly different between on the screen and in practice.',
      category: "men's clothing",
      image: 'https://fakestoreapi.com/img/71YXzeOuslL._AC_UY879_.jpg',
      rating_rate: 2.1,
      rating_count: 430
    },
    {
      title: "John Hardy Women's Legends Naga Gold & Silver Dragon Station Chain Bracelet",
      price: 695,
      description: "From our Legends Collection, the Naga was inspired by the mythical water dragon.",
      category: 'jewelery',
      image: 'https://fakestoreapi.com/img/71pWzhdJNwL._AC_UL640_QL65_ML3_.jpg',
      rating_rate: 4.6,
      rating_count: 400
    },
    {
      title: 'Solid Gold Petite Micropave',
      price: 168,
      description: 'Satisfaction Guaranteed. Return or exchange within 30 days of purchase.',
      category: 'jewelery',
      image: 'https://fakestoreapi.com/img/61sbMiUnoGL._AC_UL640_QL65_ML3_.jpg',
      rating_rate: 3.9,
      rating_count: 70
    },
    {
      title: 'White Gold Plated Princess',
      price: 9.99,
      description: "Classic Created Wedding Engagement Solitaire Diamond Promise Ring for Her.",
      category: 'jewelery',
      image: 'https://fakestoreapi.com/img/71YAIFU48IL._AC_UL640_QL65_ML3_.jpg',
      rating_rate: 3,
      rating_count: 400
    },
    {
      title: 'Pierced Owl Rose Gold Plated Stainless Steel Double',
      price: 10.99,
      description: 'Rose Gold Plated Double Flared Tunnel Plug Earrings.',
      category: 'jewelery',
      image: 'https://fakestoreapi.com/img/51UDEzMJVpL._AC_UL640_QL65_ML3_.jpg',
      rating_rate: 1.9,
      rating_count: 100
    },
    {
      title: 'WD 2TB Elements Portable External Hard Drive',
      price: 64,
      description: 'USB 3.0 and USB 2.0 Compatibility Fast data transfers.',
      category: 'electronics',
      image: 'https://fakestoreapi.com/img/61IBBVJvSDL._AC_SY879_.jpg',
      rating_rate: 3.3,
      rating_count: 203
    },
    {
      title: 'SanDisk SSD PLUS 1TB Internal SSD',
      price: 109,
      description: 'Easy upgrade for faster boot up, shutdown, application load and response.',
      category: 'electronics',
      image: 'https://fakestoreapi.com/img/61U7T1koQqL._AC_SX679_.jpg',
      rating_rate: 2.9,
      rating_count: 470
    },
    {
      title: 'Silicon Power 256GB SSD 3D NAND A55',
      price: 109,
      description: '3D NAND flash are applied to deliver high transfer speeds.',
      category: 'electronics',
      image: 'https://fakestoreapi.com/img/71kWymZ+c+L._AC_SX679_.jpg',
      rating_rate: 4.8,
      rating_count: 319
    },
    {
      title: 'WD 4TB Gaming Drive Works with Playstation 4',
      price: 114,
      description: "Expand your PS4 gaming experience, Play anywhere Fast and easy.",
      category: 'electronics',
      image: 'https://fakestoreapi.com/img/61mtL65D4cL._AC_SX679_.jpg',
      rating_rate: 4.8,
      rating_count: 400
    },
    {
      title: "Women's 3-in-1 Snowboard Jacket Winter Coats",
      price: 56.99,
      description: 'Note:The Jackets is US standard size, Please choose size as your usual wear.',
      category: "women's clothing",
      image: 'https://fakestoreapi.com/img/51Y5NI-I5jL._AC_UX679_.jpg',
      rating_rate: 2.6,
      rating_count: 235
    },
    {
      title: "Women's Solid Short Sleeve Moisture",
      price: 7.95,
      description: '100% Polyester, Machine wash, 100% cationic polyester interlock.',
      category: "women's clothing",
      image: 'https://fakestoreapi.com/img/61sbMiUnoGL._AC_UL640_QL65_ML3_.jpg',
      rating_rate: 2.9,
      rating_count: 146
    },
    {
      title: "Women's Removable Hooded Faux Leather Moto Biker Jacket",
      price: 29.95,
      description: '100% POLYURETHANE(shell) 100% POLYESTER(lining) 75% POLYESTER 25% COTTON (SWEATER).',
      category: "women's clothing",
      image: 'https://fakestoreapi.com/img/81XH0e8fefL._AC_UY879_.jpg',
      rating_rate: 2.9,
      rating_count: 340
    },
    {
      title: "Women's Short Sleeve Moisture",
      price: 9.85,
      description: '95% RAYON 5% SPANDEX, Made in USA or Imported.',
      category: "women's clothing",
      image: 'https://fakestoreapi.com/img/71z3kpMAYsL._AC_UY879_.jpg',
      rating_rate: 4.2,
      rating_count: 185
    }
  ];

  // Check if products already exist
  db.get('SELECT COUNT(*) as count FROM products', (err, row) => {
    if (err) {
      console.error('Error checking products:', err);
      return;
    }

    if (row.count === 0) {
      console.log('Seeding sample products...');
      const stmt = db.prepare(
        'INSERT INTO products (title, price, description, category, image, rating_rate, rating_count) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );

      sampleProducts.forEach(product => {
        stmt.run([
          product.title,
          product.price,
          product.description,
          product.category,
          product.image,
          product.rating_rate,
          product.rating_count
        ]);
      });

      stmt.finalize((err) => {
        if (err) {
          console.error('Error seeding products:', err);
        } else {
          console.log(`Successfully seeded ${sampleProducts.length} products`);
        }
        db.close();
      });
    } else {
      console.log('Products already exist, skipping seed');
      db.close();
    }
  });
});

