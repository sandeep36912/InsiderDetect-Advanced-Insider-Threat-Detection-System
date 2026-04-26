require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const http = require("http");
const { Server } = require("socket.io");

const logger = require("./utils/logger");
const errorHandler = require("./middleware/errorHandler");

const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const projectRoutes = require("./routes/project.routes");
const activityRoutes = require("./routes/activity.routes");
const adminRoutes = require("./routes/admin.routes");

const { ensureAdminUser, ensureDemoProjects } = require("./setup"); // I will create a setup.js for these

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  }
});

// Set security HTTP headers
app.use(helmet());

// Middleware to inject io into req
app.use((req, res, next) => {
  req.io = io;
  next();
});

app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:3000",
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs for development
  message: "Too many requests from this IP, please try again later."
});

app.use("/api/", apiLimiter);

// Routes
app.get("/", (_req, res) => {
  res.json({ message: "Insider Threat backend is running", health: "/api/health" });
});

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/admin", adminRoutes);

// Global Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function start() {
  if (!process.env.JWT_SECRET) {
    logger.error("JWT_SECRET missing. Copy .env.example to .env and set values.");
    process.exit(1);
  }
  
  try {
    await ensureAdminUser();
    await ensureDemoProjects();
    
    server.listen(PORT, () => {
      logger.info(`Backend running at http://localhost:${PORT}`);
    });
  } catch (error) {
    logger.error("Server startup failed:", error);
    process.exit(1);
  }
}

start();
