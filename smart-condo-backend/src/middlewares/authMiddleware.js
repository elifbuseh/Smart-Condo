// src/middlewares/authMiddleware.js
const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
  // 1. Header'dan token'ı al (Format: "Bearer <token>")
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  // 2. Token yoksa içeri alma
  if (!token) {
    return res.status(401).json({ message: "Erişim reddedildi. Token yok." });
  }

  // 3. Token geçerli mi diye kontrol et
  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ message: "Token geçersiz veya süresi dolmuş." });
    }

    // 4. Token geçerliyse, içindeki kullanıcı bilgisini isteğe ekle
    req.user = user;
    next(); // Sonraki işleme geç (Controller'a git)
  });
};

module.exports = authenticateToken;