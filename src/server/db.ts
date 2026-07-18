import fs from "fs";
import path from "path";

export interface QuestionGrade {
  questionId: string;
  question: string;
  answer: string;
  score: number;      // 0 to 10
  goodPoints: string[]; // 1-3 positive aspects
  badPoints: string[];  // 1-3 areas for improvement
  feedback: string;    // actionable advice
}

export interface Attempt {
  id: string;
  articleTitle: string;
  articleUrl?: string;
  topic: string;
  language: "en" | "zh";
  score: number;      // average score (0 to 10)
  date: string;       // ISO string
  grades: QuestionGrade[];
  suggestRetry: boolean;
}

export interface UserProfile {
  username: string;
  attempts: Attempt[];
}

const DB_DIR = process.env.VERCEL ? "/tmp" : path.join(process.cwd(), "data");
const DB_FILE = path.join(DB_DIR, "db.json");

function ensureDbFile() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ users: {} }, null, 2), "utf8");
  }
}

export function getUser(username: string): UserProfile {
  ensureDbFile();
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const data = JSON.parse(raw);
    const normalizedUsername = username.trim().toLowerCase();
    
    if (!data.users[normalizedUsername]) {
      // Create new user profile, preserving original capitalization for display
      data.users[normalizedUsername] = {
        username: username.trim(),
        attempts: []
      };
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
    }
    return data.users[normalizedUsername];
  } catch (err) {
    console.error("Error reading DB:", err);
    return { username: username.trim(), attempts: [] };
  }
}

export function saveAttempt(username: string, attempt: Attempt): UserProfile {
  ensureDbFile();
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const data = JSON.parse(raw);
    const normalizedUsername = username.trim().toLowerCase();
    
    if (!data.users[normalizedUsername]) {
      data.users[normalizedUsername] = {
        username: username.trim(),
        attempts: []
      };
    }
    
    data.users[normalizedUsername].attempts.push(attempt);
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
    return data.users[normalizedUsername];
  } catch (err) {
    console.error("Error writing attempt to DB:", err);
    throw err;
  }
}

export function clearUserHistory(username: string): UserProfile {
  ensureDbFile();
  try {
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const data = JSON.parse(raw);
    const normalizedUsername = username.trim().toLowerCase();
    
    if (data.users[normalizedUsername]) {
      data.users[normalizedUsername].attempts = [];
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
    }
    return data.users[normalizedUsername] || { username, attempts: [] };
  } catch (err) {
    console.error("Error clearing DB:", err);
    throw err;
  }
}
