// src/middlewares/roleMiddleware.js

const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    // req.user, authMiddleware (kimlik kontrolü) aşamasından gelmelidir.
    if (!req.user) {
      return res.status(401).json({ message: "Lütfen önce giriş yapın." });
    }

    // Kullanıcının rolü, izin verilen roller listesinde var mı?
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: "Erişim Reddedildi: Bu işlemi yapmaya yetkiniz bulunmuyor." 
      });
    }

    // Eğer rolü yetiyorsa, isteği ilgili Controller'a ilet
    next();
  };
};

module.exports = authorizeRoles;