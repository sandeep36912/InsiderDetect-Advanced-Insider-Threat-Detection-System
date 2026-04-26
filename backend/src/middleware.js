const jwt = require("jsonwebtoken");
const AppError = require("./utils/AppError");

function authRequired(req, res, next) {
  let token;
  if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  } else if (req.headers.authorization && req.headers.authorization.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  }

  if (!token) return next(new AppError("Missing token", 401));

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload;
    next();
  } catch (error) {
    return next(new AppError("Invalid or expired token", 401));
  }
}

function roleRequired(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return next(new AppError("Insufficient role", 403));
    }
    next();
  };
}

module.exports = { authRequired, roleRequired };
