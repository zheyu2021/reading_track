import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import AudioInput from "./components/AudioInput";
import { VocabularyQuiz } from "./components/VocabularyPractice";
import {
  BookOpen,
  Award,
  TrendingUp,
  Sparkles,
  LogIn,
  LogOut,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Languages,
  ArrowRight,
  User,
  History,
  FileText,
  HelpCircle,
  BookMarked,
  Volume2,
  Mic,
  Lightbulb,
  CornerDownRight,
  Trash2,
  Lock,
  Key,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

// Shared Types
interface VocabularyItem {
  word: string;
  pinyinOrPhonetic: string;
}

interface VocabQuizQuestion {
  word: string;
  questionText: string;
  options?: string[];
  correctAnswer: string;
}

interface Question {
  id: string;
  question: string;
}

interface QuestionGrade {
  questionId: string;
  question: string;
  answer: string;
  score: number;      // 0 to 10
  goodPoints: string[];
  badPoints: string[];
  feedback: string;
}

interface Attempt {
  id: string;
  articleTitle: string;
  articleUrl?: string;
  topic: string;
  language: "en" | "zh";
  score: number;      // average score (0 to 10)
  date: string;       // ISO String
  grades: QuestionGrade[];
  suggestRetry: boolean;
}

interface UserProfile {
  username: string;
  attempts: Attempt[];
}

interface Recommendation {
  type: "explore" | "improve" | "maintenance";
  topic: string;
  score?: number;
  message: string;
}

// Sample articles for quick testing
const ENGLISH_SAMPLES = [
  {
    title: "NASA's Voyager 1 Sends Signal After Months of Silence",
    url: "https://www.nasa.gov/news/voyager-1-updates",
    topic: "Technology & Science",
    text: "NASA's aging Voyager 1 spacecraft has successfully transmitted readable telemetry and science data back to Earth after engineers applied a highly complex remote software patch. Launched in 1977, the explorer is now more than 15 billion miles away in interstellar space. In late 2023, a single malfunctioning chip in the spacecraft's Flight Data Subsystem (FDS) began corrupting its data streams, rendering the transmissions incomprehensible. Over several months, engineers worked meticulously to relocate the damaged code and reprogram the FDS computer, overcoming the 45-hour round-trip radio communication delay. This historic triumph of engineering and creative troubleshooting extends the lifetime of humanity's most distant ambassador, allowing it to continue cataloging the raw mysteries of deep space."
  },
  {
    title: "The Rise of Offshore Wind Power in Global Energy Transition",
    url: "https://www.iea.org/reports/offshore-wind",
    topic: "Environment & Climate",
    text: "Offshore wind energy is rapidly expanding as a vital pillar of the global shift towards renewable energy, with massive installations scaling up in the North Sea and across the Atlantic coast. Due to stronger and more consistent ocean winds, offshore turbines generate significantly more electricity than their onshore counterparts. However, the sector faces prominent hurdles including soaring manufacturing costs, global supply chain bottlenecks, and complex ecological impacts on marine wildlife. Environmental scientists stress the importance of balancing aggressive green development with marine habitat conservation. As countries strive to meet net-zero carbon goals, the next decade of offshore wind development will hinge on engineering breakthroughs, standardized construction regulations, and robust public-private funding."
  }
];

const CHINESE_SAMPLES = [
  {
    title: "人工智能在医疗诊断中的最新应用与伦理讨论",
    url: "https://www.health-tech-news.org/ai-medical",
    topic: "Health & Medicine",
    text: "人工智能技术在医疗诊断领域取得了突破性进展，特别是在医学影像识别与早期肿瘤筛查中，AI算法的精准度已能媲美甚至超越资深临床医生。然而，这项技术的广泛应用也引发了深层次的伦理讨论。首先是数据隐私问题，训练高精度AI模型需要海量的患者个人病历与基因数据，如何确保数据不被滥用成为当务之急。其次，当AI诊断出现失误并导致医疗事故时，责任归属究竟在于开发AI的科技公司、操作系统的医院，还是签字确认的医生？最后，过度依赖AI辅助决策可能会削弱医患之间的信任与人文关怀。专家呼吁，政府应尽快制定全面的法规，确保医疗AI在安全、透明与以人为本的前提下发展。"
  },
  {
    title: "可再生能源在亚洲城市的发展与挑战",
    url: "https://www.asia-green-energy.org/urban-renewables",
    topic: "Environment & Climate",
    text: "随着亚洲各大都市人口爆发式增长与工业化进程加速，各国政府正积极推动将可再生能源（如太阳能、生物质能及屋顶微型风力发电）融入城市基础设施中。在新加坡与东京，高密度的摩天大楼纷纷安装了新一代高效率的光伏玻璃。然而，亚洲城市在绿能转型中面临独特的空间挑战。由于都市土地资源极度匮乏，大型风力或太阳能电厂难以在市区布局。此外，老旧的都市电网在面对可再生能源的“间歇性”波动时，容易出现供电不稳的风险。为了克服这些难题，新一代的智能微电网（Smart Microgrid）与大规模电池储能系统（BESS）正在加速部署，这将是亚洲实现绿色低碳智慧城市的关键一步。"
  }
];

export default function App() {
  // Authentication State
  const [username, setUsername] = useState<string>(() => {
    return localStorage.getItem("news_oral_tutor_username") || "";
  });
  const [apiToken, setApiToken] = useState<string>(() => {
    return localStorage.getItem("news_oral_tutor_api_token") || "";
  });
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loginInput, setLoginInput] = useState("");
  const [apiTokenInput, setApiTokenInput] = useState(() => {
    return localStorage.getItem("news_oral_tutor_api_token") || "";
  });

  // Input Stage State
  const [language, setLanguage] = useState<"en" | "zh">("en");
  const [articleUrl, setArticleUrl] = useState("");
  const [articleText, setArticleText] = useState("");
  const [activeTab, setActiveTab] = useState<"url" | "text">("url");

  // App Workflow States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePractice, setActivePractice] = useState<{
    articleText: string;
    title: string;
    topic: string;
    vocabulary?: VocabularyItem[];
    vocabQuiz?: VocabQuizQuestion[];
    comprehensionQuestions?: Question[];
    oralQuestions?: Question[];
    language: "en" | "zh";
    articleUrl?: string;
  } | null>(null);

  // Practice Stage State
  const [answers, setAnswers] = useState<Record<string, string>>({});
  
  // Results Stage State
  const [gradingResult, setGradingResult] = useState<Attempt | null>(null);

  // Load User Stats on Startup or Login/Token change
  useEffect(() => {
    if (username && apiToken) {
      fetchUserProfile(username, apiToken);
    } else if (username && !apiToken) {
      // Force logout to login screen to fill in the authorization token
      setUsername("");
    }
  }, [username, apiToken]);

  const fetchUserProfile = async (uname: string, tokenToUse: string = apiToken) => {
    if (!tokenToUse) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/user/${encodeURIComponent(uname)}`, {
        headers: { "X-API-Token": tokenToUse },
      });
      if (res.status === 401) {
        handleLogout();
        throw new Error("Invalid API Authorization Token. Please log in again with the correct key.");
      }
      if (!res.ok) throw new Error("Failed to load user statistics");
      const data = await res.json();
      setUserProfile(data.user);
      setRecommendations(data.recommendations);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Unable to sync statistics with server. Data will be saved locally.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginInput.trim()) return;
    if (!apiTokenInput.trim()) {
      setError("An API Authorization Token is required to communicate with Gemini services.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const tokenCandidate = apiTokenInput.trim();
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-API-Token": tokenCandidate
        },
        body: JSON.stringify({ username: loginInput.trim() }),
      });
      let data: any = {};
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        const text = await res.text();
        throw new Error(text || `Login failed (Status ${res.status})`);
      }
      
      if (res.status === 401) {
        throw new Error(data.error || "Incorrect API Authorization Token. Please verify and try again.");
      }
      if (!res.ok) throw new Error(data.error || "Login failed");
      
      const loggedUser = data.user.username;
      
      // Save Token
      setApiToken(tokenCandidate);
      localStorage.setItem("news_oral_tutor_api_token", tokenCandidate);
      
      // Save Username
      setUsername(loggedUser);
      localStorage.setItem("news_oral_tutor_username", loggedUser);
      
      setUserProfile(data.user);
      setRecommendations(data.recommendations);
    } catch (err: any) {
      setError(err.message || "Failed to log in. Please check if backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setUsername("");
    setUserProfile(null);
    setRecommendations([]);
    localStorage.removeItem("news_oral_tutor_username");
    
    // Clear Token
    setApiToken("");
    localStorage.removeItem("news_oral_tutor_api_token");
    setApiTokenInput("");

    // Clear interactive practice states
    setActivePractice(null);
    setAnswers({});
    setGradingResult(null);
  };

  const handleClearHistory = async () => {
    if (!username) return;
    if (!confirm("Are you sure you want to clear all your statistics, learning curves, and practice logs? This cannot be undone.")) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/user/${encodeURIComponent(username)}/history`, {
        method: "DELETE",
        headers: { "X-API-Token": apiToken }
      });
      let data: any = {};
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        const text = await res.text();
        throw new Error(text || `Failed to clear history (Status ${res.status})`);
      }
      
      if (res.status === 401) {
        handleLogout();
        throw new Error("Invalid API Authorization Token. Please log in again.");
      }
      if (!res.ok) throw new Error(data.error || "Failed to clear history");
      
      setUserProfile(data.user);
      setRecommendations(data.recommendations);
      setGradingResult(null);
      alert("Practice records successfully reset!");
    } catch (err: any) {
      setError(err.message || "Could not clear history on the server.");
    } finally {
      setLoading(false);
    }
  };

  // Quick Load Sample
  const loadSample = (sample: typeof ENGLISH_SAMPLES[0]) => {
    setArticleUrl(sample.url);
    setArticleText(sample.text);
    setActiveTab("text"); // Switch to text paste to show content
  };

  // Generate Questions via Express backend Proxy
  const handleGenerateQuestions = async () => {
    if (activeTab === "url" && !articleUrl.trim()) {
      setError("Please key in a valid news article URL");
      return;
    }
    if (activeTab === "text" && articleText.trim().length < 20) {
      setError("Please paste a longer news article (minimum 20 characters) to analyze");
      return;
    }

    setLoading(true);
    setError(null);
    setGradingResult(null);
    setAnswers({});

    try {
      const payload = {
        url: activeTab === "url" ? articleUrl.trim() : undefined,
        text: activeTab === "text" ? articleText.trim() : undefined,
        language,
      };

      const res = await fetch("/api/questions/generate", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-API-Token": apiToken
        },
        body: JSON.stringify(payload),
      });

      let data: any = {};
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        const text = await res.text();
        if (text.includes("<!doctype") || text.includes("<html")) {
          throw new Error(
            language === "zh"
              ? "伺服器返回了非預期的頁面。這通常意指 AI 服務目前繁忙、超載或超出配額。請稍後再試！"
              : "The server returned an unexpected HTML page. This usually means the AI service is currently busy, overloaded, or out of quota. Please try again in a moment!"
          );
        }
        throw new Error(text || `Generation error (Status ${res.status})`);
      }

      if (res.status === 401) {
        handleLogout();
        throw new Error("Invalid API Authorization Token. Please log in again.");
      }

      if (!res.ok) {
        throw new Error(data.error || "Generation error");
      }

      setActivePractice({
        articleText: data.articleText,
        title: data.title,
        topic: data.topic,
        vocabulary: data.vocabulary,
        vocabQuiz: data.vocabQuiz,
        comprehensionQuestions: data.comprehensionQuestions,
        oralQuestions: data.oralQuestions,
        language: data.language,
        articleUrl: activeTab === "url" ? articleUrl.trim() : undefined,
      });
      
      // Initialize empty answers
      const initialAnswers: Record<string, string> = {};
      if (data.comprehensionQuestions) {
        data.comprehensionQuestions.forEach((q: Question) => {
          initialAnswers[q.id] = "";
        });
      }
      if (data.oralQuestions) {
        data.oralQuestions.forEach((q: Question) => {
          initialAnswers[q.id] = "";
        });
      }
      setAnswers(initialAnswers);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred while generating questions. Please try copy-pasting the text instead.");
    } finally {
      setLoading(false);
    }
  };

  // Grade student answers via Express backend Proxy
  const handleSubmitAnswers = async () => {
    if (!activePractice) return;

    const allQuestions = [
      ...(activePractice.comprehensionQuestions || []),
      ...(activePractice.oralQuestions || [])
    ];

    // Check if at least one question is answered
    const unansweredCount = allQuestions.filter(q => !((answers[q.id] as string) || "").trim()).length;
    if (unansweredCount === allQuestions.length) {
      alert(language === "zh" ? "请至少填答一道理解题或口试题！" : "Please respond to at least one comprehension or oral question!");
      return;
    }

    setLoading(true);
    setError(null);

    const questionsAndAnswers = allQuestions.map(q => ({
      id: q.id,
      question: q.question,
      answer: answers[q.id] || ""
    }));

    try {
      const res = await fetch("/api/questions/grade", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-API-Token": apiToken
        },
        body: JSON.stringify({
          username,
          articleTitle: activePractice.title,
          articleUrl: activePractice.articleUrl,
          articleText: activePractice.articleText,
          topic: activePractice.topic,
          language: activePractice.language,
          questionsAndAnswers,
        }),
      });

      let data: any = {};
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await res.json();
      } else {
        const text = await res.text();
        if (text.includes("<!doctype") || text.includes("<html")) {
          throw new Error(
            language === "zh"
              ? "伺服器評分返回了非預期的頁面（可能是評分引擎超載或配額不足）。請稍後再試！"
              : "The grading server returned an unexpected HTML page (the evaluation service may be overloaded or out of quota). Please try again in a moment!"
          );
        }
        throw new Error(text || `Grading error (Status ${res.status})`);
      }

      if (res.status === 401) {
        handleLogout();
        throw new Error("Invalid API Authorization Token. Please log in again.");
      }

      if (!res.ok) {
        throw new Error(data.error || "Grading error");
      }

      setGradingResult(data.attempt);
      setUserProfile(data.user);
      setRecommendations(data.recommendations);
      
      // Scroll to result view
      setTimeout(() => {
        document.getElementById("grades-result-card")?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Could not complete grading. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Retry same article to generate brand new questions
  const handleRetryArticle = () => {
    if (!activePractice) return;
    setArticleText(activePractice.articleText);
    setArticleUrl(activePractice.articleUrl || "");
    setActiveTab(activePractice.articleUrl ? "url" : "text");
    setActivePractice(null);
    setGradingResult(null);
    setAnswers({});
    handleGenerateQuestions();
  };

  // Prepare data for Recharts Learning Curve
  const getChartData = () => {
    if (!userProfile || !userProfile.attempts || userProfile.attempts.length === 0) {
      return [];
    }

    return userProfile.attempts.map((att, idx) => {
      const d = new Date(att.date);
      const formattedDate = `${d.getMonth() + 1}/${d.getDate()}`;
      return {
        name: `Article ${idx + 1}`,
        date: formattedDate,
        title: att.articleTitle,
        topic: att.topic,
        score: att.score,
      };
    });
  };

  const chartData = getChartData();

  // Helper for computing general stats
  const totalArticles = userProfile?.attempts.length || 0;
  const overallAvg = totalArticles > 0 
    ? (userProfile!.attempts.reduce((sum, item) => sum + item.score, 0) / totalArticles).toFixed(1)
    : "0.0";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col antialiased">
      {/* Header Bar */}
      <header className="sticky top-0 z-50 bg-white border-b border-slate-200/80 shadow-xs backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 text-white p-2.5 rounded-xl shadow-xs">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-sans font-bold text-lg tracking-tight text-slate-900 flex items-center gap-1.5">
                News Oral Tutor
                <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full font-medium border border-blue-100">AI Powered</span>
              </h1>
              <p className="text-[11px] font-mono text-slate-500 tracking-wide uppercase">Comprehension & Speaking coach</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {username ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-[10px] font-mono text-slate-400">Student Profile</span>
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1 justify-end">
                    <User className="w-3.5 h-3.5 text-blue-500" />
                    {username}
                  </span>
                </div>
                <div className="hidden md:flex flex-col text-right">
                  <span className="text-[10px] font-mono text-slate-400">Security Access</span>
                  <span className="text-[11px] font-bold text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                    <Lock className="w-3 h-3 text-emerald-500" />
                    Authorized
                  </span>
                </div>
                <button
                  id="logout-btn"
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-600 hover:text-red-600 bg-slate-100 hover:bg-red-50 border border-slate-200 hover:border-red-100 rounded-lg transition-all font-medium cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <div className="text-xs text-slate-500 font-mono">Sign in to track progress</div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Flow */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Loading Overlay */}
        {loading && (
          <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-xl max-w-sm w-full text-center flex flex-col items-center gap-4 border border-slate-100">
              <RefreshCw className="w-10 h-10 text-blue-600 animate-spin" />
              <div>
                <h3 className="font-semibold text-slate-950 text-base">Analyzing news with Gemini AI</h3>
                <p className="text-xs text-slate-500 mt-1">Please wait while we evaluate texts, extract high-order topics, and construct specialized oral questions...</p>
              </div>
            </div>
          </div>
        )}

        {/* Column 1: Workspace area (8 cols on desktop) */}
        <section className="lg:col-span-8 flex flex-col gap-6">
          
          {/* Global Error Banner */}
          {error && (
            <div className="bg-amber-50 border-l-4 border-amber-500 text-amber-900 p-4 rounded-r-xl shadow-xs flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-semibold">Attention Required</p>
                <p className="mt-0.5 text-slate-700 leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          {/* Login Screen (If not authenticated) */}
          {!username ? (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-6 sm:p-10 shadow-xs text-center max-w-md mx-auto my-12 flex flex-col items-center gap-6">
              <div className="bg-blue-50 text-blue-600 p-4 rounded-2xl">
                <Languages className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-950">Oral Comprehension Workspace</h2>
                <p className="text-xs text-slate-500 mt-2 max-w-xs leading-relaxed">
                  Welcome! This tutor tests oral comprehension by extracting core values from Chinese & English news. Enter a student ID/name to sync your scores.
                </p>
              </div>

              <form onSubmit={handleLogin} className="w-full flex flex-col gap-4">
                <div className="text-left">
                  <label className="text-xs font-semibold text-slate-700 ml-1">Username / Student ID</label>
                  <input
                    type="text"
                    required
                    value={loginInput}
                    onChange={(e) => setLoginInput(e.target.value)}
                    placeholder="e.g. Rachel_Chow_99"
                    className="mt-1 w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white outline-none transition-all font-mono"
                  />
                </div>
                <div className="text-left">
                  <label className="text-xs font-semibold text-slate-700 ml-1 flex items-center gap-1">
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                    API Authorization Token
                  </label>
                  <input
                    type="password"
                    required
                    value={apiTokenInput}
                    onChange={(e) => setApiTokenInput(e.target.value)}
                    placeholder="e.g. sg-oral-token"
                    className="mt-1 w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white outline-none transition-all font-mono"
                  />
                  <p className="text-[10px] text-slate-400 mt-1.5 leading-normal">
                    Enter the system security key. Default is <code className="bg-slate-100 px-1 py-0.5 rounded font-bold font-mono">sg-oral-token</code> unless customized in environment variables.
                  </p>
                </div>
                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer mt-1"
                >
                  Start Practicing <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Practice Prep Stage */}
              {!activePractice && (
                <div className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-6">
                  
                  {/* Two Different Language Fields Wrapper */}
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-5">
                      <div className="flex items-center gap-2">
                        <Languages className="w-5 h-5 text-slate-500" />
                        <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">Language Target Selection</h2>
                      </div>
                      <div className="text-xs font-mono text-slate-400">Oral Exams (DSE/GCSE style)</div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 p-1 bg-slate-100 rounded-xl">
                      <button
                        onClick={() => {
                          setLanguage("en");
                          setError(null);
                        }}
                        className={`py-2.5 px-4 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                          language === "en"
                            ? "bg-white text-blue-700 shadow-xs"
                            : "text-slate-600 hover:bg-slate-200/50"
                        }`}
                      >
                        <span className="text-sm">🇬🇧</span> English Articles (英美新聞)
                      </button>
                      <button
                        onClick={() => {
                          setLanguage("zh");
                          setError(null);
                        }}
                        className={`py-2.5 px-4 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                          language === "zh"
                            ? "bg-white text-blue-700 shadow-xs"
                            : "text-slate-600 hover:bg-slate-200/50"
                        }`}
                      >
                        <span className="text-sm">🇨🇳 / 🇸🇬</span> Chinese Articles (简体中文新闻)
                      </button>
                    </div>
                  </div>

                  {/* Setup how to load the article */}
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                        {language === "zh" ? "步驟 1：輸入文章來源" : "Step 1: Input Article Source"}
                      </h3>
                      <div className="flex items-center gap-3 text-[11px]">
                        <button
                          onClick={() => setActiveTab("url")}
                          className={`font-semibold pb-1 border-b-2 transition-all cursor-pointer ${
                            activeTab === "url"
                              ? "border-blue-600 text-blue-600"
                              : "border-transparent text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          {language === "zh" ? "新聞網址" : "News URL"}
                        </button>
                        <button
                          onClick={() => setActiveTab("text")}
                          className={`font-semibold pb-1 border-b-2 transition-all cursor-pointer ${
                            activeTab === "text"
                              ? "border-blue-600 text-blue-600"
                              : "border-transparent text-slate-400 hover:text-slate-600"
                          }`}
                        >
                          {language === "zh" ? "貼上原文" : "Paste Text Content"}
                        </button>
                      </div>
                    </div>

                    {activeTab === "url" ? (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          {language === "zh" ? "新聞網址" : "News Article URL"}
                        </label>
                        <input
                          type="url"
                          value={articleUrl}
                          onChange={(e) => setArticleUrl(e.target.value)}
                          placeholder={
                            language === "zh"
                              ? "貼上新聞文章連結 (例如: https://news.example.com/artical)"
                              : "Paste article URL (e.g., https://www.nytimes.com/tech-news)"
                          }
                          className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white outline-none transition-all font-mono"
                        />
                        <p className="text-[11px] text-slate-400 mt-1">
                          {language === "zh"
                            ? "註：部分新聞網站禁止自動抓取，如果抓取失敗，請選用「貼上原文」功能。"
                            : "Note: Some publications block web scraping. If parsing fails, switch to the 'Paste Text' tab above."}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          {language === "zh" ? "文章全文內容 (最少20字)" : "Article Body Text (Min 20 characters)"}
                        </label>
                        <textarea
                          rows={6}
                          value={articleText}
                          onChange={(e) => setArticleText(e.target.value)}
                          placeholder={
                            language === "zh"
                              ? "請將要練習的中文新聞段落或全文粘貼到此處..."
                              : "Paste the English news article paragraphs or entire content here..."
                          }
                          className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white outline-none transition-all resize-y leading-relaxed font-sans"
                        />
                      </div>
                    )}
                  </div>

                  {/* Sample Selector for fast onboarding */}
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/50">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2.5">
                      <Lightbulb className="w-4 h-4 text-amber-500" />
                      <span>{language === "zh" ? "快速测试：选择范例文章" : "Quick Test: Choose a Sample Article"}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      {(language === "en" ? ENGLISH_SAMPLES : CHINESE_SAMPLES).map((sample, idx) => (
                        <button
                          key={idx}
                          onClick={() => loadSample(sample)}
                          className="flex-1 text-left p-2.5 bg-white border border-slate-200 hover:border-blue-400 hover:bg-blue-50/20 rounded-lg text-[11px] transition-all cursor-pointer flex flex-col gap-1 shadow-2xs"
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="px-1.5 py-0.5 bg-slate-100 text-[9px] font-mono font-medium rounded text-slate-600 uppercase border border-slate-200/50">
                              {sample.topic}
                            </span>
                            <span className="text-blue-500 font-semibold">{language === "zh" ? "载入" : "Load"} →</span>
                          </div>
                          <span className="font-semibold text-slate-800 line-clamp-1">{sample.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Run question generation */}
                  <button
                    onClick={handleGenerateQuestions}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-3 px-5 rounded-xl shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    {language === "zh" ? "开始分析文章并生成题目" : "Generate Questions"}
                  </button>

                </div>
              )}

              {/* Active Practice Stage */}
              {activePractice && !gradingResult && (
                <div className="flex flex-col gap-6">
                  
                  {/* Article Reference Block */}
                  <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
                      <span className="text-[11px] font-mono text-slate-400 tracking-wide uppercase flex items-center gap-1">
                        <BookMarked className="w-3.5 h-3.5 text-blue-500" />
                        {activePractice.language === "zh" ? "當前文章練習材料" : "Reading Material Under Test"}
                      </span>
                      <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-mono font-semibold rounded-full border border-blue-100 uppercase">
                        {activePractice.topic}
                      </span>
                    </div>

                    <h2 className="text-base font-bold text-slate-900 leading-snug">
                      {activePractice.title}
                    </h2>
                    {activePractice.articleUrl && (
                      <a
                        href={activePractice.articleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-blue-500 hover:underline mt-1 inline-block font-mono truncate max-w-full"
                      >
                        {activePractice.articleUrl}
                      </a>
                    )}

                    {/* Collapsible content drawer */}
                    <details className="mt-3 group border border-slate-100 rounded-xl bg-slate-50/50 p-2 text-xs">
                      <summary className="font-semibold text-slate-600 cursor-pointer list-none flex items-center justify-between p-1 select-none">
                        <span>{language === "zh" ? "📖 阅读文章全文" : "📖 Show Full Article Text"}</span>
                        <span className="text-[10px] group-open:rotate-180 transition-transform font-mono">▼</span>
                      </summary>
                      <p className="mt-3 text-slate-700 leading-relaxed text-[11px] bg-white p-3 rounded-lg border border-slate-200/30 whitespace-pre-wrap max-h-60 overflow-y-auto font-sans">
                        {activePractice.articleText}
                      </p>
                    </details>

                    {/* Vocabulary learning & self-test block */}
                    {((activePractice.vocabulary && activePractice.vocabulary.length > 0) || (activePractice.vocabQuiz && activePractice.vocabQuiz.length > 0)) && (
                      <div className="mt-5 border-t border-slate-100 pt-5 animate-fade-in">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                            <BookOpen className="w-4 h-4 text-indigo-600" />
                            {activePractice.language === "zh" ? "第一部分：核心词汇与评估测试" : "Part 1: Core Vocabulary & Quiz"}
                          </span>
                          <span className="text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-mono font-bold">
                            {activePractice.vocabulary?.length || 0} {activePractice.language === "zh" ? "词词卡" : "Words"}
                          </span>
                        </div>

                        {/* Interactive Vocab matching / MCQs with statistical feedback */}
                        <VocabularyQuiz 
                          vocabulary={activePractice.vocabulary || []} 
                          vocabQuiz={activePractice.vocabQuiz || []} 
                          language={activePractice.language} 
                        />
                      </div>
                    )}
                  </div>

                  {/* Part 2: Text Comprehension Section */}
                  {activePractice.comprehensionQuestions && activePractice.comprehensionQuestions.length > 0 && (
                    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-4 animate-fade-in">
                      <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileText className="w-5 h-5 text-indigo-600" />
                          <h3 className="text-sm font-bold text-slate-900 font-sans">
                            {activePractice.language === "zh" ? "第二部分：阅读理解（键盘键入回答）" : "Part 2: Text Comprehension (Key-in Answers)"}
                          </h3>
                        </div>
                        <span className="text-[10px] bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded font-mono font-bold">
                          {activePractice.comprehensionQuestions.length} {activePractice.language === "zh" ? "题" : "Questions"}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                        {activePractice.language === "zh"
                          ? "请仔细阅读上方原文，对以下针对性问题进行思考并在输入框中键盘键入你的回答。考官将据此分析你对文章事实与核心事实的理解深度。"
                          : "Carefully study the article. Type your direct, factual and interpretive answers below. Gemini AI will evaluate your reading comprehension depth."}
                      </p>

                      <div className="flex flex-col gap-4 mt-1">
                        {activePractice.comprehensionQuestions.map((q, idx) => (
                          <div
                            key={q.id}
                            className="p-4 bg-slate-50/50 rounded-xl border border-slate-100 hover:border-slate-200/80 transition-all flex flex-col gap-3"
                          >
                            <div className="flex items-start gap-2.5">
                              <span className="bg-indigo-100 text-indigo-700 text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <p className="text-xs font-bold text-slate-900 leading-relaxed font-sans">{q.question}</p>
                            </div>

                            <textarea
                              rows={3}
                              value={answers[q.id] || ""}
                              onChange={(e) =>
                                setAnswers({
                                  ...answers,
                                  [q.id]: e.target.value,
                                })
                              }
                              placeholder={
                                activePractice.language === "zh"
                                  ? "请输入你对该问题的书面理解回答..."
                                  : "Type your written comprehension answer here..."
                              }
                              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all leading-relaxed font-sans"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Part 3: Oral Insights Challenge Section */}
                  {activePractice.oralQuestions && activePractice.oralQuestions.length > 0 && (
                    <div className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-4 animate-fade-in">
                      <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Mic className="w-5 h-5 text-amber-600" />
                          <h3 className="text-sm font-bold text-slate-900 font-sans">
                            {activePractice.language === "zh" ? "第三部分：口语表达与洞察力挑战（录音/口述作答）" : "Part 3: Oral Insights Challenge (Microphone Response)"}
                          </h3>
                        </div>
                        <span className="text-[10px] bg-amber-50 text-amber-700 px-2.5 py-0.5 rounded font-mono font-bold">
                          {activePractice.oralQuestions.length} {activePractice.language === "zh" ? "题" : "Questions"}
                        </span>
                      </div>

                      <div className="bg-amber-50/50 text-slate-700 p-3 rounded-xl text-[11px] border border-amber-100 leading-relaxed flex items-start gap-2">
                        <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 animate-pulse" />
                        <div>
                          <p className="font-bold text-amber-950">
                            {activePractice.language === "zh" ? "🎤 新加坡中学口试高分指南" : "🎤 High-Score Oral Tips"}
                          </p>
                          <p className="mt-0.5 text-[10px] text-slate-600 leading-normal font-sans">
                            {activePractice.language === "zh"
                              ? "此部分聚焦深层社会洞察、个人见解与逻辑表达。请模拟口试考场，口述作答。点击下方的麦克风图标直接录音，我们将自动为您转录并评定你的口述组织与高级词汇运用能力！"
                              : "This section evaluates critical thinking, personal insights, and rhetoric. Simulate an oral examination. Record your spoken answer directly, or upload audio to transcribe automatically!"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-4 mt-1">
                        {activePractice.oralQuestions.map((q, idx) => (
                          <div
                            key={q.id}
                            className="p-4 bg-slate-50/50 rounded-xl border border-slate-100 hover:border-slate-200/80 transition-all flex flex-col gap-3"
                          >
                            <div className="flex items-start gap-2.5">
                              <span className="bg-amber-100 text-amber-700 text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <p className="text-xs font-bold text-slate-900 leading-relaxed font-sans">{q.question}</p>
                            </div>

                            <div className="space-y-3">
                              <textarea
                                rows={3}
                                value={answers[q.id] || ""}
                                onChange={(e) =>
                                  setAnswers({
                                    ...answers,
                                    [q.id]: e.target.value,
                                  })
                                }
                                placeholder={
                                  activePractice.language === "zh"
                                    ? "请说出你的口语答案（可直接键入，或使用下方的麦克风录音、上传录音档功能自动转录）..."
                                    : "Type your response (type directly or record/upload audio below to transcribe)..."
                                }
                                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all leading-relaxed font-sans"
                              />

                              {/* Audio Input Recording/Uploading & Transcription Component */}
                              <AudioInput
                                questionId={q.id}
                                language={activePractice.language}
                                onTranscribed={(text) => {
                                  setAnswers((prev) => {
                                    const existing = prev[q.id] || "";
                                    const separator = existing ? " " : "";
                                    return {
                                      ...prev,
                                      [q.id]: existing + separator + text,
                                    };
                                  });
                                }}
                                existingAnswer={answers[q.id] || ""}
                              />

                              <div className="flex items-center justify-between mt-1 px-1">
                                <span className="text-[10px] font-mono text-slate-400">
                                  {answers[q.id]?.length || 0} {activePractice.language === "zh" ? "字" : "chars"}
                                </span>
                                <span className="text-[10px] text-slate-400 flex items-center gap-1 select-none">
                                  <Volume2 className="w-3 h-3 text-slate-400 animate-pulse" />
                                  {activePractice.language === "zh" ? "新加坡本地口语模拟评定已启用" : "Singapore secondary school oral check enabled"}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Submission and Control Bar */}
                  <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-3xs flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={() => {
                        setActivePractice(null);
                        setAnswers({});
                      }}
                      className="flex-1 py-2.5 px-4 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-200 transition-all cursor-pointer"
                    >
                      {activePractice.language === "zh" ? "取消本次练习" : "Cancel Practice"}
                    </button>
                    <button
                      onClick={handleSubmitAnswers}
                      className="flex-2 py-2.5 px-4 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs hover:shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer font-bold"
                    >
                      <Award className="w-4 h-4" />
                      {activePractice.language === "zh" ? "提交全套答案并进行 AI 口试评估" : "Submit Responses for AI Evaluation"}
                    </button>
                  </div>
                </div>
              )}

              {/* Grading Results Feed */}
              {gradingResult && (
                <div id="grades-result-card" className="flex flex-col gap-6 scroll-mt-6">
                  
                  {/* Executive Overview Grade Panel */}
                  <div className="bg-white border-2 border-slate-200 rounded-2xl p-6 shadow-sm relative overflow-hidden">
                    <div className="absolute right-0 top-0 translate-x-1/4 -translate-y-1/4 bg-blue-50 w-44 h-44 rounded-full -z-0 opacity-40"></div>
                    
                    <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
                      <div className="flex flex-col gap-2 text-center md:text-left">
                        <span className="text-[11px] font-mono text-blue-600 font-semibold uppercase tracking-wider flex items-center justify-center md:justify-start gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          AI Evaluated Oral Performance
                        </span>
                        <h2 className="text-xl font-black text-slate-900 leading-snug">
                          {gradingResult.articleTitle}
                        </h2>
                        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mt-1">
                          <span className="px-2 py-0.5 bg-slate-100 text-[10px] font-mono text-slate-600 rounded border border-slate-200">
                            {gradingResult.topic}
                          </span>
                          <span className="px-2 py-0.5 bg-slate-100 text-[10px] font-mono text-slate-600 rounded border border-slate-200">
                            {gradingResult.language === "zh" ? "🇭🇰 繁體中文" : "🇬🇧 English"}
                          </span>
                          <span className="text-xs text-slate-400 font-mono">
                            {new Date(gradingResult.date).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      {/* Large Circular Score badge */}
                      <div className="shrink-0 flex flex-col items-center gap-1 bg-slate-50 border border-slate-200 p-4 rounded-2xl min-w-36 text-center shadow-2xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Average Score</span>
                        <div className="flex items-baseline gap-0.5">
                          <span className={`text-4xl font-black ${
                            gradingResult.score >= 8.0 
                              ? "text-emerald-600" 
                              : gradingResult.score >= 6.0 
                              ? "text-blue-600" 
                              : "text-amber-600"
                          }`}>
                            {gradingResult.score}
                          </span>
                          <span className="text-slate-400 text-sm font-semibold">/10</span>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                          gradingResult.score >= 8.0 
                            ? "bg-emerald-50 text-emerald-700" 
                            : gradingResult.score >= 6.0 
                            ? "bg-blue-50 text-blue-700" 
                            : "bg-amber-50 text-amber-700"
                        }`}>
                          {gradingResult.score >= 8.0 
                            ? (gradingResult.language === "zh" ? "表現優異" : "Outstanding")
                            : gradingResult.score >= 6.0 
                            ? (gradingResult.language === "zh" ? "合格通過" : "Satisfactory")
                            : (gradingResult.language === "zh" ? "建議重讀" : "Needs Review")}
                        </span>
                      </div>
                    </div>

                    {/* Retry recommendation notification */}
                    <div className={`mt-6 p-4 rounded-xl text-xs border ${
                      gradingResult.suggestRetry
                        ? "bg-amber-50 text-amber-900 border-amber-200/60"
                        : "bg-emerald-50 text-emerald-900 border-emerald-200/60"
                    }`}>
                      <div className="flex items-start gap-3">
                        {gradingResult.suggestRetry ? (
                          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-bold text-slate-900">
                            {gradingResult.suggestRetry 
                              ? (gradingResult.language === "zh" ? "⚠️ 建議重新閱讀文章並重試" : "⚠️ Improvement Advised: Let's Reread!") 
                              : (gradingResult.language === "zh" ? "🎉 恭喜你順利通過口試" : "🎉 Great Job Passing your Oral Test!")}
                          </p>
                          <p className="mt-1 text-slate-700 leading-relaxed font-sans text-[11px]">
                            {gradingResult.retryMessage}
                          </p>
                          {gradingResult.suggestRetry && (
                            <button
                              onClick={handleRetryArticle}
                              className="mt-3.5 px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              {gradingResult.language === "zh" ? "重新閱讀並生成一組新問題" : "Reread and Generate 3-5 New Questions"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Individual Question grades */}
                  <div className="flex flex-col gap-5">
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">
                      Detailed Questions Feedback Breakdown
                    </h3>

                    {gradingResult.grades.map((grade, idx) => (
                      <div key={grade.questionId} className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs flex flex-col gap-4">
                        
                        {/* Title and individual score badge */}
                        <div className="flex items-start justify-between border-b border-slate-100 pb-3 gap-4">
                          <div className="flex items-start gap-2.5">
                            <span className="bg-slate-100 text-slate-700 text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <p className="text-xs font-bold text-slate-900 font-sans leading-relaxed">{grade.question}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <span className="text-[10px] text-slate-400 block uppercase tracking-wider font-mono">Score</span>
                            <span className={`text-base font-black ${
                              grade.score >= 8 ? "text-emerald-600" : grade.score >= 6 ? "text-blue-600" : "text-amber-600"
                            }`}>
                              {grade.score}/10
                            </span>
                          </div>
                        </div>

                        {/* Student Answer */}
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 text-xs">
                          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-1">Your Response:</span>
                          <p className="text-slate-700 italic font-sans leading-relaxed whitespace-pre-wrap">
                            {grade.answer ? `"${grade.answer}"` : `(No Answer Provided)`}
                          </p>
                        </div>

                        {/* Good & Bad points lists */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          
                          {/* Good points */}
                          <div className="bg-emerald-50/20 border border-emerald-100 rounded-xl p-3.5 text-xs flex flex-col gap-2">
                            <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span>{gradingResult.language === "zh" ? "優點 / 表達強項 (Good Points)" : "Strengths / Good Points"}</span>
                            </div>
                            <ul className="list-none space-y-1.5 pl-1">
                              {grade.goodPoints.map((gp, gIdx) => (
                                <li key={gIdx} className="text-slate-700 leading-relaxed flex items-start gap-2 text-[11px]">
                                  <span className="text-emerald-500 font-bold shrink-0 mt-0.5">✓</span>
                                  <span>{gp}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          {/* Bad points */}
                          <div className="bg-rose-50/20 border border-rose-100 rounded-xl p-3.5 text-xs flex flex-col gap-2">
                            <div className="flex items-center gap-1.5 font-bold text-rose-800">
                              <AlertCircle className="w-4 h-4 text-rose-500" />
                              <span>{gradingResult.language === "zh" ? "改善空間 / 弱項 (Bad Points)" : "Weaknesses / Areas for Improvement"}</span>
                            </div>
                            <ul className="list-none space-y-1.5 pl-1">
                              {grade.badPoints.map((bp, bIdx) => (
                                <li key={bIdx} className="text-slate-700 leading-relaxed flex items-start gap-2 text-[11px]">
                                  <span className="text-rose-400 font-bold shrink-0 mt-0.5">⚠</span>
                                  <span>{bp}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                        </div>

                        {/* Coach feedback text */}
                        <div className="border-t border-slate-100 pt-3 flex items-start gap-2.5 text-xs">
                          <Volume2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 animate-pulse" />
                          <div className="leading-relaxed">
                            <span className="font-bold text-blue-900 block mb-0.5">
                              {gradingResult.language === "zh" ? "口試考官輔導回饋：" : "Oral Board Coaching Advice:"}
                            </span>
                            <p className="text-slate-600 font-sans text-[11px] italic leading-relaxed">{grade.feedback}</p>
                          </div>
                        </div>

                      </div>
                    ))}
                  </div>

                  {/* Complete & Try Another Button */}
                  <div className="flex justify-end gap-3 pt-4">
                    <button
                      onClick={() => {
                        setActivePractice(null);
                        setGradingResult(null);
                        setArticleUrl("");
                        setArticleText("");
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2.5 px-6 rounded-xl shadow-xs hover:shadow-md transition-all flex items-center gap-1.5 cursor-pointer font-bold"
                    >
                      <span>Try Another News Article</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                </div>
              )}
            </>
          )}

        </section>

        {/* Column 2: Dashboard stats, Learning curve charts & Suggestions (4 cols on desktop) */}
        <section className="lg:col-span-4 flex flex-col gap-6">

          {/* Quick Stats overview */}
          {username && userProfile && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <History className="w-5 h-5 text-slate-500" />
                <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wide">Comprehension Dashboard</h2>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl">
                  <span className="text-[10px] text-slate-400 block uppercase font-mono">Articles Tested</span>
                  <span className="text-2xl font-black text-slate-900">{totalArticles}</span>
                </div>
                <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl">
                  <span className="text-[10px] text-slate-400 block uppercase font-mono">Cumulative Avg</span>
                  <span className={`text-2xl font-black ${
                    Number(overallAvg) >= 8.0 
                      ? "text-emerald-600" 
                      : Number(overallAvg) >= 6.0 
                      ? "text-blue-600" 
                      : "text-slate-900"
                  }`}>{overallAvg} <span className="text-xs font-normal text-slate-400">/10</span></span>
                </div>
              </div>
            </div>
          )}

          {/* Learning Curve Chart */}
          {username && userProfile && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-blue-600" />
                  <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wide">My Learning Curve</h2>
                </div>
                <span className="text-[10px] font-mono text-slate-400 uppercase">Topic progress</span>
              </div>

              {chartData.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                        <YAxis stroke="#94a3b8" domain={[0, 10]} fontSize={10} tickLine={false} />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const d: any = payload[0].payload;
                              return (
                                <div className="bg-slate-950 text-white p-2.5 rounded-lg text-[10px] shadow-md border border-slate-800 max-w-44 leading-normal">
                                  <p className="font-bold border-b border-slate-800 pb-1 mb-1 line-clamp-1">{d.title}</p>
                                  <p><span className="text-slate-400">Topic:</span> {d.topic}</p>
                                  <p><span className="text-slate-400">Score:</span> <strong className="text-blue-400">{d.score}/10</strong></p>
                                  <p><span className="text-slate-400">Date:</span> {d.date}</p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="score"
                          stroke="#2563eb"
                          strokeWidth={2.5}
                          dot={{ r: 4, strokeWidth: 2, fill: "#ffffff" }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="text-[10px] text-slate-400 text-center">
                    Each point represents your oral score per article attempt over time.
                  </p>
                </div>
              ) : (
                <div className="py-10 text-center flex flex-col items-center justify-center gap-2">
                  <FileText className="w-8 h-8 text-slate-300" />
                  <p className="text-xs text-slate-500 font-sans max-w-xs leading-relaxed">
                    No data points available yet. Complete your first reading exercise to plot your speaking learning curve!
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Suggested Topics to Read (AI Recommendations) */}
          {username && userProfile && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                <Sparkles className="w-5 h-5 text-amber-500 animate-pulse" />
                <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wide">Target Reading Advice</h2>
              </div>

              {recommendations.length > 0 ? (
                <div className="flex flex-col gap-3 max-h-72 overflow-y-auto pr-1">
                  {recommendations.map((rec, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 shadow-3xs ${
                        rec.type === "explore"
                          ? "bg-blue-50/30 border-blue-100 text-blue-900"
                          : rec.type === "improve"
                          ? "bg-amber-50/30 border-amber-100 text-amber-900"
                          : "bg-emerald-50/30 border-emerald-100 text-emerald-900"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold flex items-center gap-1 uppercase tracking-wide text-[9px] px-1.5 py-0.5 rounded-md font-mono bg-white border">
                          {rec.type === "explore" ? "🌐 Explore Topic" : rec.type === "improve" ? "📈 Boost Skill" : "🏆 Mastery"}
                        </span>
                        <span className="font-semibold text-[11px] text-slate-900">{rec.topic}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed font-sans">{rec.message}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">
                  Generate and grade some articles. The coach will analyze your history to recommend custom news topics.
                </p>
              )}
            </div>
          )}

          {/* Practice History log */}
          {username && userProfile && userProfile.attempts.length > 0 && (
            <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center gap-1.5">
                  <History className="w-4.5 h-4.5 text-slate-400" />
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">Session History</h3>
                </div>
                <button
                  onClick={handleClearHistory}
                  className="text-[10px] text-slate-400 hover:text-red-500 flex items-center gap-0.5 transition-colors font-medium cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Reset
                </button>
              </div>

              <div className="flex flex-col gap-2 max-h-44 overflow-y-auto pr-1">
                {userProfile.attempts.map((att) => (
                  <button
                    key={att.id}
                    onClick={() => {
                      setGradingResult(att);
                      setActivePractice(null);
                    }}
                    className="w-full text-left p-2.5 bg-slate-50/50 hover:bg-blue-50/20 border border-slate-150 hover:border-blue-200 rounded-lg text-xs transition-all flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-bold text-slate-800 truncate block leading-normal">{att.articleTitle}</span>
                      <span className="text-[10px] text-slate-400 font-mono block">
                        {att.topic} • {att.language === "zh" ? "中文" : "English"}
                      </span>
                    </div>
                    <div className={`shrink-0 text-right px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                      att.score >= 8.0 
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-100" 
                        : att.score >= 6.0 
                        ? "bg-blue-50 text-blue-700 border border-blue-100" 
                        : "bg-amber-50 text-amber-700 border border-amber-100"
                    }`}>
                      {att.score}/10
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

        </section>
      </main>

      {/* Footer credits */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-400 select-none">
        <p className="max-w-7xl mx-auto px-4">
          News Oral Tutor is designed as a secure secondary school speaking coach. Built using Express + React + Tailwind + Google Gemini 3.5.
        </p>
      </footer>
    </div>
  );
}
