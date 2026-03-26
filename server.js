const express = require('express');
const cors = require('cors');
const initSqlJs = require('sql.js');
const path = require('path');
const bcrypt = require('bcrypt');

const app = express();
const PORT = process.env.PORT || 3000;

// Global db instance (Vercel serverless için)
let db;

// Vercel için in-memory database
async function getDatabase() {
  if (!db) {
    const SQL = await initSqlJs();
    db = new SQL.Database();
    
    // Tabloları oluştur
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'admin',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS dansites (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        value INTEGER UNIQUE NOT NULL
      );

      CREATE TABLE IF NOT EXISTS calculations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        dansite INTEGER NOT NULL,
        results TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS stock (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        dns INTEGER NOT NULL,
        blok_no TEXT,
        blok_eni REAL NOT NULL,
        blok_boyu REAL NOT NULL,
        blok_yuksekligi REAL NOT NULL,
        uretim_tarihi DATETIME DEFAULT CURRENT_TIMESTAMP,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Varsayılan admin kullanıcısı oluştur
    const passwordHash = await bcrypt.hash('atlas123', 10);
    try {
      db.run('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)',
        ['admin', passwordHash, 'admin']);
    } catch (e) {
      // Admin zaten var, ignore
    }

    // Varsayılan dansiteleri ekle
    const defaultDansites = [18, 20, 22, 25, 28, 30, 33, 35, 38, 40];
    defaultDansites.forEach(d => {
      try {
        db.run('INSERT OR IGNORE INTO dansites (value) VALUES (?)', [d]);
      } catch (e) {
        // Ignore duplicates
      }
    });
  }
  return db;
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// ==================== AUTH API ====================

// Login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Kullanıcı adı ve şifre gerekli'
    });
  }

  try {
    const database = await getDatabase();
    const stmt = database.prepare('SELECT * FROM users WHERE username = ?');
    stmt.bind([username]);
    const hasRow = stmt.step();
    
    if (!hasRow) {
      stmt.free();
      return res.status(401).json({
        success: false,
        message: 'Kullanıcı adı veya şifre hatalı'
      });
    }
    
    const user = stmt.getAsObject();
    stmt.free();

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    
    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: 'Kullanıcı adı veya şifre hatalı'
      });
    }

    // Basit token oluştur
    const token = Buffer.from(`${username}:${Date.now()}`).toString('base64');

    res.json({
      success: true,
      message: 'Giriş başarılı',
      token: token,
      user: {
        username: user.username,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Sunucu hatası'
    });
  }
});

// Logout
app.post('/api/auth/logout', (req, res) => {
  res.json({
    success: true,
    message: 'Çıkış yapıldı'
  });
});

// Oturum kontrolü (basitleştirilmiş)
app.get('/api/auth/check', (req, res) => {
  // Token kontrolü (client-side localStorage'dan)
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    try {
      const decoded = Buffer.from(token, 'base64').toString('utf-8');
      const [username] = decoded.split(':');
      
      if (username) {
        return res.json({
          authenticated: true,
          user: { username }
        });
      }
    } catch (e) {
      // Token geçersiz
    }
  }
  
  res.json({ authenticated: false });
});

// ==================== API Endpoints ====================

// Dansiteleri getir
app.get('/api/dansites', async (req, res) => {
  try {
    const database = await getDatabase();
    const stmt = database.prepare('SELECT * FROM dansites ORDER BY value ASC');
    const dansites = [];
    while (stmt.step()) {
      dansites.push(stmt.getAsObject());
    }
    stmt.free();
    res.json(dansites);
  } catch (error) {
    console.error('Dansites error:', error);
    res.status(500).json({ error: 'Veritabanı hatası' });
  }
});

// Dansite ekle
app.post('/api/dansites', async (req, res) => {
  const { value } = req.body;
  try {
    const database = await getDatabase();
    database.run('INSERT INTO dansites (value) VALUES (?)', [value]);
    res.json({ success: true, value });
  } catch (error) {
    res.status(400).json({ error: 'Dansite zaten mevcut veya hatalı değer!' });
  }
});

// Dansite sil
app.delete('/api/dansites/:value', async (req, res) => {
  const { value } = req.params;
  const database = await getDatabase();
  database.run('DELETE FROM dansites WHERE value = ?', [value]);
  res.json({ success: true });
});

// Hesaplama kaydet
app.post('/api/calculations', async (req, res) => {
  const { date, dansite, results } = req.body;
  const database = await getDatabase();
  database.run(
    'INSERT INTO calculations (date, dansite, results) VALUES (?, ?, ?)',
    [date, dansite, JSON.stringify(results)]
  );
  res.json({ success: true });
});

// Günlük hesaplamaları getir
app.get('/api/calculations/daily/:date', async (req, res) => {
  const { date } = req.params;
  const database = await getDatabase();
  const stmt = database.prepare('SELECT * FROM calculations WHERE date = ?');
  stmt.bind([date]);
  const calculations = [];
  while (stmt.step()) {
    const calc = stmt.getAsObject();
    calc.results = JSON.parse(calc.results);
    calculations.push(calc);
  }
  stmt.free();
  res.json(calculations);
});

// Tüm hesaplamaları getir
app.get('/api/calculations', async (req, res) => {
  const database = await getDatabase();
  const stmt = database.prepare('SELECT * FROM calculations ORDER BY created_at DESC');
  const calculations = [];
  while (stmt.step()) {
    const calc = stmt.getAsObject();
    calc.results = JSON.parse(calc.results);
    calculations.push(calc);
  }
  stmt.free();
  res.json(calculations);
});

// Geçmişi temizle
app.delete('/api/calculations', async (req, res) => {
  const database = await getDatabase();
  database.run('DELETE FROM calculations');
  res.json({ success: true });
});

// ==================== STOK API ====================

// Tüm stokları getir
app.get('/api/stock', async (req, res) => {
  const database = await getDatabase();
  const stmt = database.prepare('SELECT * FROM stock ORDER BY dns ASC, blok_yuksekligi ASC');
  const stocks = [];
  while (stmt.step()) {
    stocks.push(stmt.getAsObject());
  }
  stmt.free();
  res.json(stocks);
});

// DNS'e göre stokları getir
app.get('/api/stock/dns/:dns', async (req, res) => {
  const { dns } = req.params;
  const database = await getDatabase();
  const stmt = database.prepare('SELECT * FROM stock WHERE dns = ? ORDER BY blok_yuksekligi ASC');
  stmt.bind([dns]);
  const stocks = [];
  while (stmt.step()) {
    stocks.push(stmt.getAsObject());
  }
  stmt.free();
  res.json(stocks);
});

// Stok ekle
app.post('/api/stock', async (req, res) => {
  const { dns, blok_no, blok_eni, blok_boyu, blok_yuksekligi, uretim_tarihi } = req.body;
  
  if (!dns || !blok_eni || !blok_boyu || !blok_yuksekligi) {
    return res.status(400).json({ error: 'Tüm alanlar zorunlu!' });
  }
  
  try {
    const database = await getDatabase();
    database.run(
      'INSERT INTO stock (dns, blok_no, blok_eni, blok_boyu, blok_yuksekligi, uretim_tarihi) VALUES (?, ?, ?, ?, ?, ?)',
      [dns, blok_no || null, blok_eni, blok_boyu, blok_yuksekligi, uretim_tarihi || null]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: 'Stok eklenemedi!' });
  }
});

// Stok güncelle
app.put('/api/stock/:id', async (req, res) => {
  const { id } = req.params;
  const { dns, blok_no, blok_eni, blok_boyu, blok_yuksekligi, uretim_tarihi } = req.body;
  
  if (!dns || !blok_eni || !blok_boyu || !blok_yuksekligi) {
    return res.status(400).json({ error: 'Tüm alanlar zorunlu!' });
  }
  
  const database = await getDatabase();
  database.run(
    'UPDATE stock SET dns = ?, blok_no = ?, blok_eni = ?, blok_boyu = ?, blok_yuksekligi = ?, uretim_tarihi = ? WHERE id = ?',
    [dns, blok_no || null, blok_eni, blok_boyu, blok_yuksekligi, uretim_tarihi || null, id]
  );
  res.json({ success: true });
});

// Stok sil
app.delete('/api/stock/:id', async (req, res) => {
  const { id } = req.params;
  const database = await getDatabase();
  database.run('DELETE FROM stock WHERE id = ?', [id]);
  res.json({ success: true });
});

// En uygun blok yüksekliğini bul (hesaplama için)
app.get('/api/stock/best/:dns', async (req, res) => {
  const { dns } = req.params;
  const database = await getDatabase();
  
  const stmt = database.prepare(`
    SELECT * FROM stock
    WHERE dns = ?
    ORDER BY created_at ASC, blok_yuksekligi ASC
  `);
  stmt.bind([dns]);
  const stocks = [];
  while (stmt.step()) {
    stocks.push(stmt.getAsObject());
  }
  stmt.free();
  
  if (stocks.length === 0) {
    return res.json(null);
  }
  
  res.json(stocks[0]);
});

// Ana sayfa
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Health check (Vercel için)
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Vercel için serverless export
module.exports = app;

// Local development için
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║   🔷 Sünger Kesim Planlama Sistemi                        ║
║                                                            ║
║   Sunucu çalışıyor: http://localhost:${PORT}                 ║
║                                                            ║
║   Veritabanı: In-Memory SQLite (Vercel uyumlu)            ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
    `);
  });
}
