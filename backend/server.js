const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");

dotenv.config();

const app = express();

app.use(cors({
  origin: [
    "https://finforgeweb.vercel.app", 
    "http://localhost:5173",          
    "http://localhost:3000"           
  ],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  credentials: true
}));
app.use(express.json());


app.get('/', (req, res) => {
    res.status(200).send('FinForge API is awake and running!');
});

// Routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/transactions", require("./routes/transactions"));
app.use("/api/habits", require("./routes/habits"));
app.use("/api/goals", require("./routes/goals"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/feedback", require("./routes/feedback"));

const PORT = process.env.PORT || 5000;

// Test API Route
app.get("/api/health", (req, res) => {
  res.json({ message: "FinForge Backend is live!" });
});

// Admin Master Key Route
app.post('/api/admin/login', (req, res) => {
    const { masterKey } = req.body;
    
    
    const SECRET_KEY = "admin123"; 

    if (masterKey === SECRET_KEY) {
        res.status(200).json({ success: true, message: "Welcome Admin" });
    } else {
        res.status(401).json({ success: false, message: "Invalid Master Key" });
    }
});

// Database Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB Connected Successfully!");
    app.listen(PORT, () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("❌ MongoDB Connection Error:", error);
  });