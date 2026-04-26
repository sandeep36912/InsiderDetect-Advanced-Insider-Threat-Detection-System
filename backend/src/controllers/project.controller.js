const { v4: uuidv4 } = require("uuid");
const { collection, getDocs, doc, setDoc, getDoc, updateDoc } = require("firebase/firestore");
const { db } = require("../firebase");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");

exports.createProject = catchAsync(async (req, res, next) => {
  const { name, deadline, fileNames = [] } = req.body;
  const id = uuidv4();
  const files = fileNames.map((name, i) => {
    let sensitivity = "normal";
    if (name.toLowerCase().includes("critical") || i % 5 === 0) sensitivity = "critical";
    else if (name.toLowerCase().includes("advanced") || i % 3 === 0) sensitivity = "advanced";
    return {
      id: `${id}-${i}`,
      name,
      sizeKb: 1 + (i % 3),
      sensitivity,
      category: "custom"
    };
  });
  
  const project = {
    id,
    name,
    deadline,
    fileNames,
    files,
    memberIds: [],
    createdAt: new Date().toISOString()
  };
  await setDoc(doc(db, "projects", id), project);
  res.status(201).json({ project });
});

exports.getProjects = catchAsync(async (req, res, next) => {
  const snapshot = await getDocs(collection(db, "projects"));
  const projects = snapshot.docs.map((d) => d.data());
  
  if (req.user.role === "admin") return res.json({ projects });

  const userRef = doc(db, "users", req.user.id);
  const userSnap = await getDoc(userRef);
  if (!userSnap.exists()) return next(new AppError("User not found", 404));
  
  const assignedProjectIds = userSnap.data().assignedProjectIds || [];
  const filtered = projects.filter((p) => assignedProjectIds.includes(p.id));
  return res.json({ projects: filtered });
});

exports.assignProject = catchAsync(async (req, res, next) => {
  const { userId } = req.body;
  const { projectId } = req.params;
  const userRef = doc(db, "users", userId);
  const projectRef = doc(db, "projects", projectId);
  const [userSnap, projectSnap] = await Promise.all([getDoc(userRef), getDoc(projectRef)]);

  if (!userSnap.exists() || !projectSnap.exists()) {
    return next(new AppError("User or project not found", 404));
  }

  const user = userSnap.data();
  const project = projectSnap.data();

  const assignedProjectIds = Array.from(new Set([...(user.assignedProjectIds || []), projectId]));
  const memberIds = Array.from(new Set([...(project.memberIds || []), userId]));

  await Promise.all([
    updateDoc(userRef, { assignedProjectIds }),
    updateDoc(projectRef, { memberIds })
  ]);
  res.json({ message: "User assigned to project" });
});
