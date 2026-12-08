import express from "express";
import "dotenv/config";
import cors from "cors";
import cookieParser from "cookie-parser";

import { initDB } from "./config/db.js";

import authRouter from "./routes/authRoutes.js";
import folderRouter from "./routes/folderRoutes.js";
import fileRouter from "./routes/fileRoutes.js";
import shareRouter from "./routes/shareRoutes.js";
import trashRouter from "./routes/trashRoutes.js";

const app = express();

const allowedOrigins = process.env.ORIGINS.split(",");
app.use(cors({ origin: allowedOrigins, credentials: true }));

app.use(cookieParser());
app.use(express.json({ limit: "100mb" }));

app.get("/", (_req, res) => res.send("Server Is Running"));

app.use("/api/auth", authRouter);
app.use("/api/folders", folderRouter);
app.use("/api/files", fileRouter);
app.use("/api/shares", shareRouter);
app.use("/api/trash", trashRouter);

app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({
        error: err.message || "Something Went Wrong!",
    });
});

const port = process.env.PORT || 3000;

initDB().then(() => {
    app.listen(port, () => {
        console.log(`Server Running At http://localhost:${port}`);
    });
});
