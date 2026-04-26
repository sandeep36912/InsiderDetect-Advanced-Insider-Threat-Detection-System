const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const { collection, getDocs, doc, setDoc, getDoc } = require("firebase/firestore");
const { db } = require("../firebase");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");

function toPublicUser(userDoc) {
  const { passwordHash, ...safe } = userDoc;
  return safe;
}

exports.createUser = catchAsync(async (req, res, next) => {
  const { name, email, password } = req.body;
  
  const id = uuidv4();
  const passwordHash = await bcrypt.hash(password, 10);
  const userDoc = {
    id,
    name,
    email,
    passwordHash,
    role: "user",
    assignedProjectIds: [],
    createdAt: new Date().toISOString()
  };
  await setDoc(doc(db, "users", id), userDoc);
  res.status(201).json({ user: toPublicUser(userDoc) });
});

exports.getUsers = catchAsync(async (req, res, next) => {
  const snapshot = await getDocs(collection(db, "users"));
  const users = snapshot.docs.map((d) => toPublicUser(d.data()));
  res.json({ users });
});

exports.getUserDashboard = catchAsync(async (req, res, next) => {
  const userRef = doc(db, "users", req.user.id);
  const riskRef = doc(db, "userRisks", req.user.id);
  const [userSnap, riskSnap] = await Promise.all([getDoc(userRef), getDoc(riskRef)]);

  if (!userSnap.exists()) return next(new AppError("User not found", 404));

  const user = userSnap.data();
  const assigned = user.assignedProjectIds || [];
  
  const projects = [];
  if (assigned.length > 0) {
    // Fetch assigned projects
    const projectsSnap = await getDocs(collection(db, "projects"));
    projectsSnap.forEach(p => {
      if (assigned.includes(p.id)) {
        projects.push(p.data());
      }
    });
  }

  res.json({
    user: toPublicUser(user),
    projects,
    risk: riskSnap.exists() ? riskSnap.data() : null
  });
});
