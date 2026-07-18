import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { getUser, saveAttempt, clearUserHistory, Attempt, QuestionGrade } from "./src/server/db.ts";
import { generateQuestions, gradeAnswers, transcribeAudio } from "./src/server/gemini.ts";

// Load environment variables
dotenv.config();

const PORT = 3000;

// Helper to strip HTML tags and scripts
function cleanHtml(html: string): string {
  // Remove scripts
  let text = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  // Remove styles
  text = text.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
  // Remove comments
  text = text.replace(/<!--[\s\S]*?-->/g, "");
  // Remove head, header, footer, nav to focus on main text
  text = text.replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, "");
  text = text.replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, "");
  text = text.replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, "");
  // Strip tags but keep spacing
  text = text.replace(/<[^>]+>/g, "\n");
  // Normalize whitespaces and line endings
  text = text.replace(/\s+/g, " ").trim();
  // Truncate to save context tokens while keeping a complete article (approx 3000 words)
  return text.substring(0, 15000);
}

// Recommendation engine helper
function getRecommendations(attempts: Attempt[]) {
  const allTopics = [
    "Technology & Science",
    "Environment & Climate",
    "Politics & Government",
    "Society & Culture",
    "Economy & Business",
    "Health & Medicine",
    "Sports & Entertainment",
  ];

  // Map of completed topics
  const topicStats: { [key: string]: { total: number; count: number } } = {};
  allTopics.forEach((t) => {
    topicStats[t] = { total: 0, count: 0 };
  });

  attempts.forEach((att) => {
    if (topicStats[att.topic]) {
      topicStats[att.topic].total += att.score;
      topicStats[att.topic].count += 1;
    }
  });

  const uncovered: string[] = [];
  const needsImprovement: { topic: string; score: number }[] = [];
  const strong: { topic: string; score: number }[] = [];

  allTopics.forEach((topic) => {
    const stats = topicStats[topic];
    if (stats.count === 0) {
      uncovered.push(topic);
    } else {
      const avg = stats.total / stats.count;
      if (avg < 7.0) {
        needsImprovement.push({ topic, score: Number(avg.toFixed(1)) });
      } else {
        strong.push({ topic, score: Number(avg.toFixed(1)) });
      }
    }
  });

  // Sort needsImprovement ascending (lowest score first)
  needsImprovement.sort((a, b) => a.score - b.score);

  // Generate recommendation list
  const recommendations: Array<{
    type: "explore" | "improve" | "maintenance";
    topic: string;
    score?: number;
    message: string;
  }> = [];

  // 1. Suggest uncovered topics
  uncovered.forEach((topic) => {
    recommendations.push({
      type: "explore",
      topic,
      message: `You haven't practiced any articles under "${topic}" yet. Exploring this topic will help diversify your vocabulary and analytical skills.`,
    });
  });

  // 2. Suggest areas needing improvement
  needsImprovement.forEach((item) => {
    recommendations.push({
      type: "improve",
      topic: item.topic,
      score: item.score,
      message: `Your average oral score in "${item.topic}" is ${item.score}/10. We recommend practicing more articles here to master its specific terminology and arguments.`,
    });
  });

  // 3. Maintenance suggest
  if (recommendations.length === 0 && strong.length > 0) {
    strong.forEach((item) => {
      recommendations.push({
        type: "maintenance",
        topic: item.topic,
        score: item.score,
        message: `Outstanding! You are doing great in "${item.topic}" (avg: ${item.score}/10). Keep up the excellent work!`,
      });
    });
  }

  return recommendations;
}

// Middleware to authorize API requests
function checkAuthToken(req: express.Request, res: express.Response, next: express.NextFunction) {
  const EXPECTED_TOKEN = (process.env.API_AUTH_TOKEN || "sg-oral-token").trim();
  
  // Try to retrieve token from X-API-Token header or standard Authorization header (Bearer)
  let userToken = req.headers["x-api-token"] as string;
  if (!userToken) {
    const authHeader = req.headers["authorization"] as string;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      userToken = authHeader.substring(7);
    }
  }

  if (!userToken || userToken.trim() !== EXPECTED_TOKEN) {
    console.warn(`[Unauthorized API Request] IP: ${req.ip} tried to access ${req.originalUrl}`);
    return res.status(401).json({
      error: "Invalid or missing API authorization token. Please key in the correct token in the app settings.",
      errorCode: "UNAUTHORIZED_TOKEN"
    });
  }

  next();
}

const app = express();

// Express middleware
app.use(express.json());

// Protect all /api endpoints with the token checker middleware
app.use("/api", checkAuthToken);

  // -------------------------------------------------------------
  // API Endpoints
  // -------------------------------------------------------------

  // Authentication & Login Profile
  app.post("/api/login", (req, res) => {
    const { username } = req.body;
    if (!username || typeof username !== "string" || !username.trim()) {
      return res.status(400).json({ error: "Username is required" });
    }
    try {
      const user = getUser(username);
      const recommendations = getRecommendations(user.attempts);
      res.json({ user, recommendations });
    } catch (error) {
      console.error("Login failed:", error);
      res.status(500).json({ error: "Failed to login" });
    }
  });

  // Fetch user profile & stats
  app.get("/api/user/:username", (req, res) => {
    const { username } = req.params;
    try {
      const user = getUser(username);
      const recommendations = getRecommendations(user.attempts);
      res.json({ user, recommendations });
    } catch (error) {
      console.error("Fetch profile failed:", error);
      res.status(500).json({ error: "Failed to retrieve profile" });
    }
  });

  // Clear user stats history
  app.delete("/api/user/:username/history", (req, res) => {
    const { username } = req.params;
    try {
      const user = clearUserHistory(username);
      const recommendations = getRecommendations([]);
      res.json({ message: "History cleared successfully", user, recommendations });
    } catch (error) {
      console.error("Clear history failed:", error);
      res.status(500).json({ error: "Failed to clear history" });
    }
  });

  // Generate Questions from Article URL or Pasted Text
  app.post("/api/questions/generate", async (req, res) => {
    const { url, text, language } = req.body;
    const selectedLanguage = language === "zh" ? "zh" : "en";

    let articleText = "";

    // 1. Get Article Text (either scrape URL or use pasted text)
    if (url && typeof url === "string" && url.trim().startsWith("http")) {
      try {
        console.log(`Scraping URL: ${url}`);
        const response = await fetch(url.trim(), {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          },
        });
        
        if (!response.ok) {
          throw new Error(`Failed to fetch article. Status: ${response.status}`);
        }
        
        const html = await response.text();
        articleText = cleanHtml(html);
        
        if (!articleText || articleText.length < 100) {
          throw new Error("Scraped text content is too short or empty. Please use the text copy-paste option.");
        }
      } catch (scrapeError: any) {
        console.error("Web scraping failed:", scrapeError);
        return res.status(400).json({
          error: `Could not fetch article from URL: ${scrapeError.message || scrapeError}. Many modern news websites prevent automated access. Please copy and paste the article text directly below instead!`,
        });
      }
    } else if (text && typeof text === "string" && text.trim().length > 20) {
      articleText = text.trim();
    } else {
      return res.status(400).json({
        error: "Please provide either a valid article URL or paste the article content (minimum 20 characters).",
      });
    }

    // 2. Call Gemini API to generate questions
    try {
      console.log(`Generating questions for article size: ${articleText.length} chars`);
      const generated = await generateQuestions(articleText, selectedLanguage);
      
      res.json({
        success: true,
        articleText,
        title: generated.title,
        topic: generated.topic,
        vocabulary: generated.vocabulary,
        vocabQuiz: generated.vocabQuiz,
        comprehensionQuestions: generated.comprehensionQuestions,
        oralQuestions: generated.oralQuestions,
        language: selectedLanguage,
      });
    } catch (geminiError: any) {
      console.error("Gemini generation failed:", geminiError);
      res.status(500).json({
        error: `AI Question Generation failed: ${geminiError.message || geminiError}. Please try again.`,
      });
    }
  });

  // Grade user's answers and record attempts
  app.post("/api/questions/grade", async (req, res) => {
    const { username, articleTitle, articleUrl, articleText, topic, language, questionsAndAnswers } = req.body;

    if (!username || !articleText || !questionsAndAnswers || !Array.isArray(questionsAndAnswers)) {
      return res.status(400).json({ error: "Missing required parameters for grading" });
    }

    try {
      console.log(`Grading answers for user: ${username}`);
      const gradeResult = await gradeAnswers(articleText, questionsAndAnswers, language === "zh" ? "zh" : "en");

      // Save to database
      const attempt: Attempt = {
        id: Math.random().toString(36).substring(2, 11),
        articleTitle,
        articleUrl,
        topic,
        language: language === "zh" ? "zh" : "en",
        score: Number(gradeResult.averageScore.toFixed(1)),
        date: new Date().toISOString(),
        grades: gradeResult.grades.map((g: any) => {
          const originalQA = questionsAndAnswers.find((qa) => qa.id === g.questionId);
          return {
            questionId: g.questionId,
            question: originalQA?.question || "",
            answer: originalQA?.answer || "",
            score: g.score,
            goodPoints: g.goodPoints,
            badPoints: g.badPoints,
            feedback: g.feedback,
          };
        }),
        suggestRetry: gradeResult.suggestRetry,
      };

      const updatedUser = saveAttempt(username, attempt);
      const recommendations = getRecommendations(updatedUser.attempts);

      res.json({
        success: true,
        attempt,
        recommendations,
        user: updatedUser,
      });
    } catch (gradeError: any) {
      console.error("Grading failed:", gradeError);
      res.status(500).json({
        error: `AI Grading failed: ${gradeError.message || gradeError}. Please try again.`,
      });
    }
  });

  // Transcribe student voice or uploaded audio recordings
  app.post("/api/transcribe", async (req, res) => {
    const { base64Data, mimeType, language } = req.body;

    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: "Missing audio recording data or format description." });
    }

    try {
      console.log(`Transcribing voice recording. Size: ${base64Data.length} characters. Type: ${mimeType}`);
      const text = await transcribeAudio(base64Data, mimeType, language === "zh" ? "zh" : "en");
      res.json({ success: true, text });
    } catch (error: any) {
      console.error("Transcription failed in API:", error);
      res.status(500).json({ error: `Audio transcription failed: ${error.message || error}` });
    }
  });

  // -------------------------------------------------------------
  // Vite Dev Server / Static Production Server & Bootstrap
  // -------------------------------------------------------------

  async function bootstrapServer() {
    if (process.env.VERCEL) {
      console.log("Running in Vercel serverless environment. Skipping dynamic port listening and Vite middlewares.");
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      console.log("Setting up Vite developer server middleware...");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } else {
      console.log("Setting up production static servers...");
      const distPath = path.join(process.cwd(), "dist");
      app.use(express.static(distPath));
      
      // Fallback for React routing
      app.get("*", (req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }

    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Full-Stack Server running at http://0.0.0.0:${PORT}`);
    });
  }

  bootstrapServer().catch((err) => {
    console.error("Critical error starting Express + Vite server:", err);
  });

  export default app;
