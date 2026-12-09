require("dotenv").config();
const path = require("path");
const express = require("express");
const helmet = require("helmet");
const connectDB = require("./config/db");

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname, "../frontend")));
app.use("/data", express.static(path.join(__dirname, "../data")));

app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/patients", require("./routes/patients"));
app.use("/api/appointments", require("./routes/appointments"));\napp.use("/api/panchakarma-sessions", require("./routes/panchakarmaSessions"));
app.use("/api/bills", require("./routes/bills"));
app.use("/api/prescriptions", require("./routes/prescriptions"));
app.use("/api/dashboard", require("./routes/dashboard"));

app.get("/", (req, res) => res.sendFile(path.join(__dirname, "../frontend/index.html")));

const port = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(port, () => console.log(`AushadhiSetu prototype running at http://localhost:${port}`)))
  .catch(error => {
    console.error("Startup failed:", error.message);
    process.exit(1);
  });
