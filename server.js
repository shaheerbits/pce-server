import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';
import { v4 as uuidv4 } from 'uuid';
import { config } from 'dotenv';

config();

const PORT = process.env.PORT || 5000;

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.send("Server is running...");
});

app.post("/run", (req, res) => {
    const { code, input = "" } = req.body;

    const safeInput = input.replace(/"/g, '\\"').replace(/\\/g, "\\\\").replace(/\n/g, "\\n");

    const jobId = uuidv4();
    const fileName = `${jobId}.py`;

    const dirPath = path.resolve(import.meta.dirname, "temp")
        .replace(/\\/g, "/")
        .replace("C:", "/c");

    const filePath = path.join(import.meta.dirname, "temp", fileName);

    fs.writeFileSync(filePath, code);

    console.log("Docker Path:", dirPath);

    exec(`docker run --rm --memory=100m --cpus=0.5 -v ${dirPath}:/app python:3.10 sh -c "printf \\"${safeInput}\\" | python /app/${fileName}"`, { timeout: 5000 }, (error, stdout, stderr) => {
        fs.unlinkSync(filePath);

        if (error) {
            if (error.killed) {
                return res.json({ output: "Execution timed out" });
            }
            return res.json({ output: error.message, })
        };
        if (stderr) return res.json({ output: stderr, });

        res.json({
            output: stdout,
        });
    });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});