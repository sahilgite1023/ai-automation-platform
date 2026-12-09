import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import workflowRoutes from "./routes/workflowRoutes.js";
import executionRoutes from "./routes/executionRoutes.js";

dotenv.config();

const app = express()

app.use(cors());
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/workflows", workflowRoutes);
app.use("/api/executions", executionRoutes);


app.get("/",(req,res)=>{
    res.status(200).json({
        message:"AI Automation Platform API is running"
    });
});


const PORT = process.env.PORT || 5000;

const startServer = async()=>{
    await connectDB();
}

app.listen(PORT,()=>{
    console.log(`http://localhost:${PORT}`)
});

startServer();