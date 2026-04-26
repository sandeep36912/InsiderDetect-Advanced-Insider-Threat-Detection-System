const { collection, getDocs, doc, getDoc, updateDoc, query, orderBy, limit } = require("firebase/firestore");
const { db } = require("../firebase");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const axios = require("axios");

const SUSPEND_SECONDS = Number(process.env.SUSPEND_SECONDS || 60);

exports.suspendUser = catchAsync(async (req, res, next) => {
  const { userId } = req.params;
  const userRef = doc(db, "users", userId);
  const riskRef = doc(db, "userRisks", userId);
  const [userSnap, riskSnap] = await Promise.all([getDoc(userRef), getDoc(riskRef)]);

  if (!userSnap.exists()) return next(new AppError("User not found", 404));
  const user = userSnap.data();
  if (user.role === "admin") {
    return next(new AppError("Admin account cannot be suspended", 400));
  }
  if (!riskSnap.exists() || riskSnap.data().riskLevel !== "High") {
    return next(new AppError("Only high-risk users can be suspended", 400));
  }

  const suspendedUntil = new Date(Date.now() + SUSPEND_SECONDS * 1000).toISOString();
  await updateDoc(userRef, { suspendedUntil });
  
  // Emit real-time force logout to the user
  if (req.io) {
    req.io.emit(`force_logout_${userId}`, { message: "Your account has been temporarily suspended due to high risk activity." });
  }

  return res.json({
    message: `User suspended for ${SUSPEND_SECONDS} seconds`,
    suspendedUntil
  });
});

exports.getDashboard = catchAsync(async (req, res, next) => {
  const [risksSnap, activitiesSnap, projectsSnap, usersSnap] = await Promise.all([
    getDocs(collection(db, "userRisks")),
    getDocs(query(collection(db, "activities"), orderBy("createdAt", "desc"), limit(200))),
    getDocs(collection(db, "projects")),
    getDocs(collection(db, "users"))
  ]);

  const risks = risksSnap.docs.map((d) => d.data());
  const activities = activitiesSnap.docs.map((d) => d.data());

  const highRiskUsers = risks
    .filter((r) => r.riskLevel === "High")
    .map((r) => ({
      userId: r.userId,
      userEmail: r.userEmail,
      latestRiskScore: r.latestRiskScore
    }));

  res.json({
    totals: {
      users: usersSnap.size,
      projects: projectsSnap.size,
      activities: activities.length
    },
    highRiskUsers,
    risks,
    activities
  });
});

exports.seedDemoProjects = catchAsync(async (req, res, next) => {
  // Logic from server.js for seeding demo projects...
  res.json({ message: "Seed demo projects endpoint (implementation preserved in server init for now)." });
});

exports.retrainModel = catchAsync(async (req, res, next) => {
  const mlUrl = new URL("/retrain", process.env.ML_API_URL).toString();
  const mlResponse = await axios.post(mlUrl);
  res.json(mlResponse.data);
});
