const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const { collection, getDocs, doc, setDoc, getDoc } = require("firebase/firestore");
const { db } = require("./firebase");
const logger = require("./utils/logger");

const ADMIN_EMAIL = "admin@insider.local";
const ADMIN_PASSWORD = "Admin@123";
const DEMO_PROJECTS = [
  { name: "Normal Operations", tag: "NORMAL" },
  { name: "Advanced Analytics", tag: "ADVANCED" },
  { name: "Critical Finance Vault", tag: "CRITICAL" }
];

async function ensureAdminUser() {
  try {
    const adminRef = doc(db, "users", "admin");
    const snap = await getDoc(adminRef);
    if (!snap.exists()) {
      const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
      await setDoc(adminRef, {
        id: "admin",
        email: ADMIN_EMAIL,
        passwordHash,
        name: "System Admin",
        role: "admin",
        assignedProjectIds: [],
        createdAt: new Date().toISOString()
      });
      logger.info("Admin user ensured.");
    }
  } catch (error) {
    logger.error("Error ensuring admin user:", error);
  }
}

function buildDemoFiles(tag) {
  const files = [];
  for (let i = 1; i <= 50; i += 1) {
    let sensitivity = "normal";
    if (tag === "ADVANCED" && i % 4 === 0) sensitivity = "advanced";
    if (tag === "CRITICAL") {
      if (i % 3 === 0) sensitivity = "critical";
      else if (i % 2 === 0) sensitivity = "advanced";
    }

    const sizeKb = 1 + (i % 2);
    files.push({
      id: `${tag}-${i}`,
      name: `${tag.toLowerCase()}_file_${String(i).padStart(2, "0")}.txt`,
      sizeKb,
      sensitivity,
      category: tag.toLowerCase()
    });
  }
  return files;
}

async function ensureDemoProjects() {
  try {
    const projectsSnap = await getDocs(collection(db, "projects"));
    const existingTypes = new Set(projectsSnap.docs.map((projectDoc) => projectDoc.data().projectType));

    const tasks = DEMO_PROJECTS.filter((projectInfo) => !existingTypes.has(projectInfo.tag)).map(
      (projectInfo) => {
      const id = uuidv4();
      const files = buildDemoFiles(projectInfo.tag);
      return setDoc(doc(db, "projects", id), {
        id,
        name: projectInfo.name,
        deadline: "2026-12-31",
        files,
        fileNames: files.map((file) => file.name),
        memberIds: [],
        projectType: projectInfo.tag,
        createdAt: new Date().toISOString()
      });
      }
    );
    if (tasks.length === 0) return;
    await Promise.all(tasks);
    logger.info("Demo projects ensured.");
  } catch (error) {
    logger.error("Error ensuring demo projects:", error);
  }
}

module.exports = {
  ensureAdminUser,
  ensureDemoProjects
};
