/**
 * Demo Data Seed Script
 * Creates 2 demo users + 1 project + 1 week of activity data
 *
 * User 1: "Ravi Sharma" – clean, normal employee
 * User 2: "Amit Verma" – suspicious insider
 *
 * Run: node seed-demo.js
 */

const { initializeApp } = require("firebase/app");
const { getFirestore, doc, setDoc, collection, getDocs, updateDoc } = require("firebase/firestore");
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");

const firebaseConfig = {
  apiKey: "AIzaSyCf6uE8hqA3nXuSIMB3M5FVMLhsrsV_GRo",
  authDomain: "project25-571ca.firebaseapp.com",
  projectId: "project25-571ca",
  storageBucket: "project25-571ca.firebasestorage.app",
  messagingSenderId: "1085232547426",
  appId: "1:1085232547426:web:21748a24800ea5d455733b"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ─── CONFIG ──────────────────────────────────────────────────────
const CLEAN_USER = {
  name: "Ravi Sharma",
  email: "ravi.sharma@company.com",
  password: "ravi1234"
};

const SUS_USER = {
  name: "Amit Verma",
  email: "amit.verma@company.com",
  password: "amit1234"
};

const PROJECT_NAME = "Project Apollo";
const PROJECT_FILES = [
  { name: "readme.md", sensitivity: "normal" },
  { name: "config.yaml", sensitivity: "normal" },
  { name: "schema.sql", sensitivity: "normal" },
  { name: "deploy_script.sh", sensitivity: "normal" },
  { name: "user_guide.pdf", sensitivity: "normal" },
  { name: "api_docs.md", sensitivity: "normal" },
  { name: "advanced_analytics.py", sensitivity: "advanced" },
  { name: "advanced_model_v2.pkl", sensitivity: "advanced" },
  { name: "advanced_report_q4.xlsx", sensitivity: "advanced" },
  { name: "advanced_pipeline.json", sensitivity: "advanced" },
  { name: "critical_credentials.env", sensitivity: "critical" },
  { name: "critical_client_db.sql", sensitivity: "critical" },
  { name: "critical_finance_2025.xlsx", sensitivity: "critical" },
  { name: "critical_employee_records.csv", sensitivity: "critical" },
];

// ─── HELPERS ─────────────────────────────────────────────────────
function daysAgo(n, hours = 9, minutes = 0) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ─── MAIN ────────────────────────────────────────────────────────
async function seed() {
  console.log("🌱 Starting demo seed...\n");

  // 1. Create Project
  const projectId = uuidv4();
  const files = PROJECT_FILES.map((f, i) => ({
    id: `${projectId}-${i}`,
    name: f.name,
    sizeKb: rand(1, 50),
    sensitivity: f.sensitivity,
    category: "custom"
  }));

  await setDoc(doc(db, "projects", projectId), {
    id: projectId,
    name: PROJECT_NAME,
    deadline: new Date(Date.now() + 30 * 86400000).toISOString(),
    fileNames: PROJECT_FILES.map(f => f.name),
    files,
    memberIds: [],
    assignedUsers: [],
    createdAt: daysAgo(14)
  });
  console.log(`✅ Project created: ${PROJECT_NAME}`);

  // 2. Create Users
  const createUser = async (cfg) => {
    const id = uuidv4();
    const passwordHash = await bcrypt.hash(cfg.password, 10);
    const userDoc = {
      id,
      name: cfg.name,
      email: cfg.email,
      passwordHash,
      role: "user",
      assignedProjectIds: [projectId],
      createdAt: daysAgo(10)
    };
    await setDoc(doc(db, "users", id), userDoc);
    // Also add to project memberIds
    return { ...userDoc, id };
  };

  const cleanUser = await createUser(CLEAN_USER);
  console.log(`✅ Clean user: ${CLEAN_USER.email} / ${CLEAN_USER.password}`);

  const susUser = await createUser(SUS_USER);
  console.log(`✅ Suspicious user: ${SUS_USER.email} / ${SUS_USER.password}`);

  // Update project with member IDs
  await updateDoc(doc(db, "projects", projectId), {
    memberIds: [cleanUser.id, susUser.id],
    assignedUsers: [cleanUser.id, susUser.id]
  });

  // 3. Generate Activity Data
  const activities = [];

  const normalFiles = files.filter(f => f.sensitivity === "normal");
  const advancedFiles = files.filter(f => f.sensitivity === "advanced");
  const criticalFiles = files.filter(f => f.sensitivity === "critical");

  // ── CLEAN USER: Ravi Sharma ─────────────────────────────────
  // Regular 9-5 office hours, only reads normal files, neat login/logout
  for (let day = 6; day >= 0; day--) {
    const loginHour = 9 + rand(0, 1);       // 9 AM or 10 AM
    const loginMin = rand(0, 15);            // early minutes
    const logoutHour = 17 + rand(0, 1);      // 5 PM or 6 PM
    const logoutMin = rand(0, 30);
    const sessionDur = (logoutHour - loginHour) * 60 + (logoutMin - loginMin);

    const loginTime = daysAgo(day, loginHour, loginMin);
    const logoutTime = daysAgo(day, logoutHour, logoutMin);

    // LOGIN
    activities.push({
      id: uuidv4(),
      userId: cleanUser.id,
      userEmail: CLEAN_USER.email,
      projectId,
      loginTime,
      logoutTime: null,
      sessionDuration: sessionDur,
      fileName: null,
      actionType: "LOGIN",
      fileSensitivity: "normal",
      fileAccessCount: 0,
      filesCopied: 0,
      sensitiveInteractions: 0,
      mlScore: 0,
      anomaly: 1,
      ruleScore: 0,
      finalRiskScore: rand(2, 12),
      riskLevel: "Low",
      alertType: "none",
      riskReasons: [],
      createdAt: loginTime
    });

    // Access 1-2 normal files per day
    const filesPerDay = rand(1, 2);
    for (let f = 0; f < filesPerDay; f++) {
      const file = pickRandom(normalFiles);
      const accessTime = daysAgo(day, loginHour + rand(1, 5), rand(0, 59));
      activities.push({
        id: uuidv4(),
        userId: cleanUser.id,
        userEmail: CLEAN_USER.email,
        projectId,
        loginTime: accessTime,
        logoutTime: null,
        sessionDuration: sessionDur,
        fileName: file.name,
        actionType: "FILE_ACCESS",
        fileSensitivity: file.sensitivity,
        fileAccessCount: 1,
        filesCopied: 0,
        sensitiveInteractions: 0,
        mlScore: 0,
        anomaly: 1,
        ruleScore: 0,
        finalRiskScore: rand(3, 10),
        riskLevel: "Low",
        alertType: "none",
        riskReasons: [],
        createdAt: accessTime
      });
    }

    // LOGOUT
    activities.push({
      id: uuidv4(),
      userId: cleanUser.id,
      userEmail: CLEAN_USER.email,
      projectId,
      loginTime: logoutTime,
      logoutTime: logoutTime,
      sessionDuration: sessionDur,
      fileName: null,
      actionType: "LOGOUT",
      fileSensitivity: "normal",
      fileAccessCount: 0,
      filesCopied: 0,
      sensitiveInteractions: 0,
      mlScore: 0,
      anomaly: 1,
      ruleScore: 0,
      finalRiskScore: rand(2, 8),
      riskLevel: "Low",
      alertType: "none",
      riskReasons: [],
      createdAt: logoutTime
    });
  }

  // ── SUSPICIOUS USER: Amit Verma ─────────────────────────────
  // Erratic hours (2 AM, 11 PM), copies critical files, many sessions per day
  for (let day = 6; day >= 0; day--) {
    // Sometimes logs in at odd hours
    const isLateNight = rand(0, 2) === 0;
    const loginHour = isLateNight ? rand(1, 4) : rand(10, 14);  // 1-4 AM or 10 AM-2 PM
    const loginMin = rand(0, 59);
    const sessionDur = rand(20, 180); // erratic session lengths
    const logoutHour = Math.min(23, loginHour + Math.floor(sessionDur / 60));
    const logoutMin = rand(0, 59);

    const loginTime = daysAgo(day, loginHour, loginMin);
    const logoutTime = daysAgo(day, logoutHour, logoutMin);

    // LOGIN
    const loginRisk = isLateNight ? rand(35, 55) : rand(15, 30);
    activities.push({
      id: uuidv4(),
      userId: susUser.id,
      userEmail: SUS_USER.email,
      projectId,
      loginTime,
      logoutTime: null,
      sessionDuration: sessionDur,
      fileName: null,
      actionType: "LOGIN",
      fileSensitivity: "normal",
      fileAccessCount: 0,
      filesCopied: 0,
      sensitiveInteractions: 0,
      mlScore: isLateNight ? 0.7 : 0.2,
      anomaly: isLateNight ? -1 : 1,
      ruleScore: loginRisk,
      finalRiskScore: loginRisk,
      riskLevel: loginRisk >= 70 ? "High" : loginRisk >= 40 ? "Medium" : "Low",
      alertType: loginRisk >= 70 ? "high" : "none",
      riskReasons: isLateNight ? ["unusual login hour", "late night access"] : [],
      createdAt: loginTime
    });

    // Copy many files — including critical/advanced
    const copyCount = rand(3, 7);
    for (let f = 0; f < copyCount; f++) {
      const isCritical = rand(0, 3) === 0;
      const isAdv = !isCritical && rand(0, 2) === 0;
      const file = isCritical ? pickRandom(criticalFiles) : isAdv ? pickRandom(advancedFiles) : pickRandom(normalFiles);
      const copyTime = daysAgo(day, loginHour + rand(0, 2), rand(0, 59));
      const sensInt = isCritical ? 2 : isAdv ? 1 : 0;
      const copyRisk = isCritical ? rand(75, 95) : isAdv ? rand(50, 75) : rand(15, 35);
      activities.push({
        id: uuidv4(),
        userId: susUser.id,
        userEmail: SUS_USER.email,
        projectId,
        loginTime: copyTime,
        logoutTime: null,
        sessionDuration: sessionDur,
        fileName: file.name,
        actionType: "FILE_COPY",
        fileSensitivity: file.sensitivity,
        fileAccessCount: 2,
        filesCopied: 1,
        sensitiveInteractions: sensInt,
        mlScore: isCritical ? 0.85 : isAdv ? 0.5 : 0.1,
        anomaly: isCritical ? -1 : 1,
        ruleScore: copyRisk,
        finalRiskScore: copyRisk,
        riskLevel: copyRisk >= 70 ? "High" : copyRisk >= 40 ? "Medium" : "Low",
        alertType: copyRisk >= 70 ? "high" : copyRisk >= 40 ? "medium" : "none",
        riskReasons: isCritical
          ? ["copied critical file", "high sensitivity interaction", `copied ${file.name}`]
          : isAdv
          ? ["copied advanced file", `copied ${file.name}`]
          : [],
        createdAt: copyTime
      });
    }

    // Also access some files
    const accessCount = rand(1, 3);
    for (let f = 0; f < accessCount; f++) {
      const file = pickRandom([...advancedFiles, ...criticalFiles]);
      const accessTime = daysAgo(day, loginHour + rand(1, 3), rand(0, 59));
      const accRisk = file.sensitivity === "critical" ? rand(40, 60) : rand(20, 40);
      activities.push({
        id: uuidv4(),
        userId: susUser.id,
        userEmail: SUS_USER.email,
        projectId,
        loginTime: accessTime,
        logoutTime: null,
        sessionDuration: sessionDur,
        fileName: file.name,
        actionType: "FILE_ACCESS",
        fileSensitivity: file.sensitivity,
        fileAccessCount: 1,
        filesCopied: 0,
        sensitiveInteractions: file.sensitivity === "critical" ? 2 : 1,
        mlScore: 0.3,
        anomaly: 1,
        ruleScore: accRisk,
        finalRiskScore: accRisk,
        riskLevel: accRisk >= 70 ? "High" : accRisk >= 40 ? "Medium" : "Low",
        alertType: "none",
        riskReasons: [],
        createdAt: accessTime
      });
    }

    // Sometimes forgets to logout (skip some days)
    if (rand(0, 3) !== 0) {
      activities.push({
        id: uuidv4(),
        userId: susUser.id,
        userEmail: SUS_USER.email,
        projectId,
        loginTime: logoutTime,
        logoutTime: logoutTime,
        sessionDuration: sessionDur,
        fileName: null,
        actionType: "LOGOUT",
        fileSensitivity: "normal",
        fileAccessCount: 0,
        filesCopied: 0,
        sensitiveInteractions: 0,
        mlScore: 0,
        anomaly: 1,
        ruleScore: 0,
        finalRiskScore: rand(5, 15),
        riskLevel: "Low",
        alertType: "none",
        riskReasons: [],
        createdAt: logoutTime
      });
    }

    // Second suspicious session at night on some days
    if (isLateNight || rand(0, 2) === 0) {
      const nightHour = rand(22, 23);
      const nightLogin = daysAgo(day, nightHour, rand(0, 59));
      const nightFile = pickRandom(criticalFiles);
      const nightRisk = rand(80, 95);

      activities.push({
        id: uuidv4(), userId: susUser.id, userEmail: SUS_USER.email, projectId,
        loginTime: nightLogin, logoutTime: null, sessionDuration: rand(10, 40),
        fileName: null, actionType: "LOGIN", fileSensitivity: "normal",
        fileAccessCount: 0, filesCopied: 0, sensitiveInteractions: 0,
        mlScore: 0.9, anomaly: -1, ruleScore: nightRisk,
        finalRiskScore: nightRisk,
        riskLevel: "High", alertType: "high",
        riskReasons: ["unusual login hour", "late night session"],
        createdAt: nightLogin
      });

      activities.push({
        id: uuidv4(), userId: susUser.id, userEmail: SUS_USER.email, projectId,
        loginTime: daysAgo(day, nightHour, rand(10, 50)), logoutTime: null,
        sessionDuration: rand(10, 40),
        fileName: nightFile.name, actionType: "FILE_COPY",
        fileSensitivity: nightFile.sensitivity,
        fileAccessCount: 2, filesCopied: 1, sensitiveInteractions: 2,
        mlScore: 0.92, anomaly: -1, ruleScore: nightRisk,
        finalRiskScore: nightRisk,
        riskLevel: "High", alertType: "high",
        riskReasons: ["copied critical file at night", `copied ${nightFile.name}`, "anomalous behavior"],
        createdAt: daysAgo(day, nightHour, rand(10, 50))
      });
    }
  }

  // 4. Write all activities to Firebase
  console.log(`\n📝 Writing ${activities.length} activity records...`);
  let count = 0;
  for (const act of activities) {
    await setDoc(doc(db, "activities", act.id), act);
    count++;
    if (count % 20 === 0) process.stdout.write(`   ${count}/${activities.length}\r`);
  }

  // 5. Write userRisks summaries
  // Clean user
  await setDoc(doc(db, "userRisks", cleanUser.id), {
    userId: cleanUser.id,
    userEmail: CLEAN_USER.email,
    latestRiskScore: 8,
    riskLevel: "Low",
    alertType: "none",
    riskReasons: [],
    lastActivityAt: daysAgo(0, 17, 30)
  });

  // Suspicious user
  await setDoc(doc(db, "userRisks", susUser.id), {
    userId: susUser.id,
    userEmail: SUS_USER.email,
    latestRiskScore: 92,
    riskLevel: "High",
    alertType: "high",
    riskReasons: ["copied critical files", "unusual login hours", "high volume file copying"],
    lastActivityAt: daysAgo(0, 23, 15)
  });

  console.log(`\n\n✅ SEED COMPLETE!`);
  console.log(`─────────────────────────────────────────`);
  console.log(`📦 Project: ${PROJECT_NAME} (${files.length} files)`);
  console.log(`📊 Activities: ${activities.length} records over 7 days`);
  console.log(`─────────────────────────────────────────`);
  console.log(`\n👤 CLEAN USER (Normal Employee):`);
  console.log(`   Email:    ${CLEAN_USER.email}`);
  console.log(`   Password: ${CLEAN_USER.password}`);
  console.log(`\n🔴 SUSPICIOUS USER (Insider Threat):`);
  console.log(`   Email:    ${SUS_USER.email}`);
  console.log(`   Password: ${SUS_USER.password}`);
  console.log(`\n🔑 Admin login remains unchanged.`);
  console.log(`─────────────────────────────────────────\n`);

  process.exit(0);
}

seed().catch(err => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
