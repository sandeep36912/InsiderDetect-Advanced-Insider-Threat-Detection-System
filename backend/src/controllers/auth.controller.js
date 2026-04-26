const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { collection, getDocs, doc, getDoc, query, where, limit } = require("firebase/firestore");
const { db } = require("../firebase");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");

function toPublicUser(userDoc) {
  const { passwordHash, ...safe } = userDoc;
  return safe;
}

exports.login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;
  const usersRef = collection(db, "users");
  const q = query(usersRef, where("email", "==", email), limit(1));
  const snapshot = await getDocs(q);

  if (snapshot.empty) return next(new AppError("Invalid credentials", 401));

  const user = snapshot.docs[0].data();
  if (user.suspendedUntil && new Date(user.suspendedUntil).getTime() > Date.now()) {
    const retryAfterSeconds = Math.ceil(
      (new Date(user.suspendedUntil).getTime() - Date.now()) / 1000
    );
    return res.status(403).json({
      message: `Account temporarily suspended. Try again in ${retryAfterSeconds} seconds.`,
      code: "ACCOUNT_SUSPENDED",
      suspendedUntil: user.suspendedUntil
    });
  }
  
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return next(new AppError("Invalid credentials", 401));

  const token = jwt.sign(
    { id: user.id, role: user.role, email: user.email, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );
  
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 8 * 60 * 60 * 1000
  });

  res.json({ user: toPublicUser(user) });
});

exports.logout = (req, res) => {
  res.clearCookie("token", { httpOnly: true, sameSite: "lax" });
  res.json({ message: "Logged out successfully" });
};

exports.getMe = catchAsync(async (req, res, next) => {
  const userRef = doc(db, "users", req.user.id);
  const snap = await getDoc(userRef);
  if (!snap.exists()) return next(new AppError("User not found", 404));
  res.json({ user: toPublicUser(snap.data()) });
});
