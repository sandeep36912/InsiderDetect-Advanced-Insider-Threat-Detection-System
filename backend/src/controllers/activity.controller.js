const { v4: uuidv4 } = require("uuid");
const { collection, getDocs, doc, setDoc, query, where, orderBy, limit, startAfter } = require("firebase/firestore");
const axios = require("axios");
const { db } = require("../firebase");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { computeRuleScore, combineScores, alertForLevel } = require("../riskEngine");

function normalizeMlResponse(data) {
  const rawAnomaly = data?.anomaly ?? data?.prediction ?? 1;
  const anomaly = Number(rawAnomaly) === -1 ? -1 : 1;
  const rawScore = Number(data?.score ?? data?.anomaly_score ?? 0);
  const score = Number.isFinite(rawScore) ? Math.max(0, Math.min(1, rawScore)) : 0;
  return { anomaly, score };
}

exports.logActivity = catchAsync(async (req, res, next) => {
  const {
    projectId = null,
    loginTime,
    logoutTime,
    sessionDuration,
    fileName,
    actionType,
    fileSensitivity = "normal",
    fileAccessCount = 0,
    filesCopied = 0,
    sensitiveInteractions = 0
  } = req.body;

  const loginHour = loginTime ? new Date(loginTime).getHours() : new Date().getHours();
  const mlPayload = {
    login_hour: loginHour,
    session_duration: sessionDuration || 0,
    file_access_count: fileAccessCount,
    files_copied: filesCopied,
    sensitive_interactions: sensitiveInteractions
  };

  let mlScore = 0;
  let anomaly = 0;

  try {
    const mlResponse = await axios.post(process.env.ML_API_URL, mlPayload);
    const normalized = normalizeMlResponse(mlResponse.data);
    mlScore = normalized.score;
    anomaly = normalized.anomaly;
  } catch (mlError) {
    // Keep prototype resilient when ML service is down.
    mlScore = 0;
    anomaly = 1;
  }

  const ruleResult = computeRuleScore({
    loginHour,
    sessionDuration,
    fileAccessCount,
    filesCopied,
    sensitiveInteractions
  });
  let { finalScore, level, reasons } = combineScores(mlScore, ruleResult);

  // Threshold rules for file copying
  if (actionType === "FILE_COPY") {
    const historySnap = await getDocs(
      query(
        collection(db, "activities"),
        where("userId", "==", req.user.id),
        where("actionType", "==", "FILE_COPY"),
        where("fileSensitivity", "==", fileSensitivity)
      )
    );
    const totalCopies = historySnap.size + 1;

    if (fileSensitivity === "critical" && totalCopies >= 3) {
      finalScore = Math.max(finalScore, 90);
      level = "High";
      if (!reasons.includes(`copied ${totalCopies} critical files`)) reasons.push(`copied ${totalCopies} critical files`);
    } else if (fileSensitivity === "advanced" && totalCopies >= 10) {
      finalScore = Math.max(finalScore, 85);
      level = "High";
      if (!reasons.includes(`copied ${totalCopies} advanced files`)) reasons.push(`copied ${totalCopies} advanced files`);
    } else if (fileSensitivity === "normal" && totalCopies >= 20) {
      finalScore = Math.max(finalScore, 75);
      level = "High";
      if (!reasons.includes(`copied ${totalCopies} normal files`)) reasons.push(`copied ${totalCopies} normal files`);
    }
  }

  const alertType = alertForLevel(level);

  const activityId = uuidv4();
  const activity = {
    id: activityId,
    userId: req.user.id,
    userEmail: req.user.email,
    projectId,
    loginTime: loginTime || new Date().toISOString(),
    logoutTime: logoutTime || null,
    sessionDuration: sessionDuration || 0,
    fileName: fileName || null,
    actionType: actionType || "FILE_ACCESS",
    fileSensitivity,
    fileAccessCount,
    filesCopied,
    sensitiveInteractions,
    mlScore,
    anomaly,
    ruleScore: ruleResult.score,
    finalRiskScore: finalScore,
    riskLevel: level,
    alertType,
    riskReasons: reasons,
    createdAt: new Date().toISOString()
  };
  await setDoc(doc(db, "activities", activityId), activity);

  const riskRef = doc(db, "userRisks", req.user.id);
  await setDoc(riskRef, {
    userId: req.user.id,
    userEmail: req.user.email,
    latestRiskScore: finalScore,
    riskLevel: level,
    alertType,
    riskReasons: reasons,
    lastActivityAt: activity.createdAt
  });
  
  // Emit real-time dashboard update
  if (req.io) {
    req.io.emit("dashboard_update", { message: "New activity logged" });
  }

  res.status(201).json({ activity });
});

exports.getActivities = catchAsync(async (req, res, next) => {
  const limitCount = parseInt(req.query.limit, 10) || 50;
  const cursor = req.query.cursor;

  let qRef;
  if (req.user.role === "admin") {
    if (cursor) {
      // Assuming cursor is the doc ID. To use startAfter with ID, we need the doc snapshot, 
      // but passing the value of the order field is easier if it's unique enough (like createdAt).
      // For proper pagination, we'd fetch the cursor document first.
      const cursorSnap = await getDocs(query(collection(db, "activities"), where("id", "==", cursor), limit(1)));
      if (!cursorSnap.empty) {
        qRef = query(collection(db, "activities"), orderBy("createdAt", "desc"), startAfter(cursorSnap.docs[0]), limit(limitCount));
      } else {
        qRef = query(collection(db, "activities"), orderBy("createdAt", "desc"), limit(limitCount));
      }
    } else {
      qRef = query(collection(db, "activities"), orderBy("createdAt", "desc"), limit(limitCount));
    }
  } else {
    // Avoid composite index dependency (userId + createdAt) for prototype.
    qRef = query(collection(db, "activities"), where("userId", "==", req.user.id));
  }

  const snapshot = await getDocs(qRef);
  let activities = snapshot.docs.map((d) => d.data());

  if (req.user.role !== "admin") {
    activities = activities.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, limitCount);
  }

  const lastVisible = snapshot.docs[snapshot.docs.length - 1];
  const nextCursor = lastVisible ? lastVisible.id : null;

  res.json({ activities, nextCursor });
});
