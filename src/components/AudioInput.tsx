import React, { useState, useRef, useEffect } from "react";
import {
  Mic,
  Square,
  Play,
  Trash2,
  Upload,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Volume2,
} from "lucide-react";

interface AudioInputProps {
  questionId: string;
  language: "en" | "zh";
  onTranscribed: (text: string) => void;
  existingAnswer: string;
}

const fileToBase64 = (file: File | Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.split(",")[1];
      resolve(base64);
    };
    reader.onerror = (error) => reject(error);
  });
};

export default function AudioInput({
  questionId,
  language,
  onTranscribed,
  existingAnswer,
}: AudioInputProps) {
  const [activeTab, setActiveTab] = useState<"record" | "upload">("record");
  
  // Media Recorder States
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  
  // File Upload States
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);

  // General Status
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up timer and object URLs on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  // Handle live recording timer
  useEffect(() => {
    if (isRecording) {
      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 120) { // Max 2 minutes
            stopRecording();
            return 120;
          }
          return prev + 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const startRecording = async () => {
    setError(null);
    setSuccessMsg(null);
    audioChunksRef.current = [];
    setRecordingSeconds(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Select supported mimeType
      let mimeType = "audio/webm";
      if (MediaRecorder.isTypeSupported) {
        if (MediaRecorder.isTypeSupported("audio/webm")) {
          mimeType = "audio/webm";
        } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4";
        } else if (MediaRecorder.isTypeSupported("audio/ogg")) {
          mimeType = "audio/ogg";
        } else if (MediaRecorder.isTypeSupported("audio/wav")) {
          mimeType = "audio/wav";
        }
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        setAudioBlob(audioBlob);
        
        const url = URL.createObjectURL(audioBlob);
        setAudioUrl(url);

        // Stop all tracks on the stream to release microphone icon/permission
        stream.getTracks().forEach((track) => track.stop());

        // Auto transcribe the recorded voice
        handleTranscribe(audioBlob, mimeType);
      };

      recorder.start(250); // Slice every 250ms
      setIsRecording(true);
    } catch (err: any) {
      console.error("Microphone access denied or failed:", err);
      setError(
        language === "zh"
          ? "無法取得麥克風權限，請確認瀏覽器已允許存取麥克風。"
          : "Could not access microphone. Please check your browser permissions."
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const clearAudio = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setAudioBlob(null);
    setSelectedFile(null);
    setSuccessMsg(null);
    setError(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setSuccessMsg(null);
    const files = e.target.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (!file.type.startsWith("audio/")) {
        setError(
          language === "zh"
            ? "不支援的文件格式。請上傳音訊檔案（如 MP3, WAV, M4A）。"
            : "Invalid file type. Please upload an audio file (e.g., MP3, WAV, M4A)."
        );
        return;
      }
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setAudioUrl(url);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    setError(null);
    setSuccessMsg(null);

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (!file.type.startsWith("audio/")) {
        setError(
          language === "zh"
            ? "不支援的文件格式。請上傳音訊檔案。"
            : "Invalid file type. Please upload an audio file."
        );
        return;
      }
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setAudioUrl(url);
    }
  };

  const triggerTranscribeUpload = () => {
    if (selectedFile) {
      handleTranscribe(selectedFile, selectedFile.type || "audio/mpeg");
    }
  };

  const handleTranscribe = async (audioSource: Blob | File, mimeType: string) => {
    setTranscribing(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const base64Data = await fileToBase64(audioSource);
      
      const apiToken = localStorage.getItem("news_oral_tutor_api_token") || "";
      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-API-Token": apiToken
        },
        body: JSON.stringify({
          base64Data,
          mimeType,
          language,
        }),
      });

      let data: any = {};
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        data = await response.json();
      } else {
        const text = await response.text();
        if (text.includes("<!doctype") || text.includes("<html")) {
          throw new Error(
            language === "zh"
              ? "伺服器返回了非預期的頁面（可能是 API 服務目前繁忙或不可用）。請稍後再試。"
              : "The server returned an unexpected page (the API service may be busy or unavailable). Please try again in a moment."
          );
        }
        throw new Error(text || `Server error (Status ${response.status})`);
      }

      if (!response.ok) {
        throw new Error(data.error || "Failed to transcribe audio.");
      }

      if (data.text && data.text.trim()) {
        onTranscribed(data.text.trim());
        setSuccessMsg(
          language === "zh"
            ? "語音轉錄成功！已自動填入上方的回答框。"
            : "Transcribed successfully! Populated text box above."
        );
      } else {
        setError(
          language === "zh"
            ? "轉錄完成，但未能識別到任何說話內容。請嘗試更大聲、更清晰地說話。"
            : "Transcribed successfully, but no spoken word detected. Please speak closer to microphone."
        );
      }
    } catch (err: any) {
      console.error(err);
      setError(
        language === "zh"
          ? `語音辨識失敗：${err.message || "請重試"}`
          : `Speech recognition failed: ${err.message || "Please try again."}`
      );
    } finally {
      setTranscribing(false);
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3 sm:p-4 text-xs flex flex-col gap-3">
      {/* Tab Switcher */}
      <div className="flex items-center justify-between border-b border-slate-200/50 pb-2">
        <span className="font-semibold text-slate-700 flex items-center gap-1.5 font-sans">
          <Volume2 className="w-3.5 h-3.5 text-blue-500" />
          {language === "zh" ? "口語回答輸入選項" : "Oral Response Input Method"}
        </span>
        <div className="flex bg-slate-200/60 p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => {
              clearAudio();
              setActiveTab("record");
            }}
            className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-all cursor-pointer ${
              activeTab === "record"
                ? "bg-white text-blue-600 shadow-2xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {language === "zh" ? "🎙️ 麥克風錄音" : "🎙️ Record Live"}
          </button>
          <button
            type="button"
            onClick={() => {
              clearAudio();
              setActiveTab("upload");
            }}
            className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-all cursor-pointer ${
              activeTab === "upload"
                ? "bg-white text-blue-600 shadow-2xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {language === "zh" ? "📁 上傳錄音檔" : "📁 Upload Audio"}
          </button>
        </div>
      </div>

      {/* Tab Contents */}
      {activeTab === "record" ? (
        <div className="flex flex-col items-center justify-center py-2.5 gap-3 bg-white rounded-lg p-3 border border-slate-100">
          {isRecording ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600"></span>
                </span>
                <span className="font-mono text-sm font-semibold text-rose-600">
                  {formatTime(recordingSeconds)}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 animate-pulse">
                {language === "zh" ? "正在錄音中...請口述你的觀點與见解" : "Recording... Voice your arguments & insights"}
              </p>
              <button
                type="button"
                onClick={stopRecording}
                className="mt-1 flex items-center justify-center gap-1 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-xs hover:shadow-md transition-all cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                {language === "zh" ? "停止並開始辨識" : "Stop & Analyze"}
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center gap-2">
              <p className="text-[11px] text-slate-500">
                {language === "zh"
                  ? "點擊下方按鈕開始說話。語音會經由 Gemini AI 自動轉為繁體中文文本。"
                  : "Click below to start speaking. Your speech will be automatically transcribed."}
              </p>
              <button
                type="button"
                onClick={startRecording}
                disabled={transcribing}
                className="flex items-center justify-center gap-1 px-4 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-xs font-semibold border border-blue-200 transition-all cursor-pointer disabled:opacity-50"
              >
                <Mic className="w-4 h-4 text-blue-600" />
                {language === "zh" ? "開始麥克風錄音" : "Start Voice Recording"}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center py-4 border-2 border-dashed rounded-lg text-center transition-all px-3 ${
            dragOver
              ? "border-blue-500 bg-blue-50/20"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <input
            id={`audio-file-input-${questionId}`}
            type="file"
            accept="audio/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <label
            htmlFor={`audio-file-input-${questionId}`}
            className="cursor-pointer flex flex-col items-center gap-2"
          >
            <div className="bg-slate-100 p-2 rounded-full text-slate-600">
              <Upload className="w-5 h-5" />
            </div>
            {selectedFile ? (
              <div className="max-w-xs">
                <p className="font-semibold text-slate-800 line-clamp-1 text-[11px]">
                  {selectedFile.name}
                </p>
                <p className="text-[10px] text-slate-400 font-mono">
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
            ) : (
              <div>
                <p className="font-semibold text-slate-700">
                  {language === "zh" ? "點擊選擇 或 拖曳音訊至此" : "Click to select or drag audio here"}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  MP3, WAV, M4A, WEBM, AAC (Max 15MB)
                </p>
              </div>
            )}
          </label>

          {selectedFile && !transcribing && (
            <button
              type="button"
              onClick={triggerTranscribeUpload}
              className="mt-3 flex items-center justify-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-semibold shadow-xs transition-all cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 animate-spin-hover" />
              {language === "zh" ? "✨ 開始 AI 語音辨識轉錄" : "✨ Transcribe Uploaded Record"}
            </button>
          )}
        </div>
      )}

      {/* Audio Playback Controls (if recording or file exists) */}
      {audioUrl && (
        <div className="flex items-center justify-between gap-3 p-2 bg-white rounded-lg border border-slate-100 shadow-2xs">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-slate-100 rounded-md text-slate-600 shrink-0">
              <Volume2 className="w-3.5 h-3.5" />
            </div>
            <audio src={audioUrl} controls className="h-6 w-full max-w-[180px] sm:max-w-[240px] text-[10px]" />
          </div>
          <button
            type="button"
            onClick={clearAudio}
            title={language === "zh" ? "清除錄音" : "Clear recording"}
            className="p-1 text-slate-400 hover:text-red-500 transition-all cursor-pointer hover:bg-red-50 rounded"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Transcription Feedback State */}
      {transcribing && (
        <div className="flex items-center gap-2 p-2 bg-blue-50/50 text-blue-800 rounded-lg border border-blue-100">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600 shrink-0" />
          <span className="font-medium text-[11px]">
            {language === "zh" ? "Gemini AI 正在聆聽並生成文本..." : "Gemini AI is transcribing your spoken answer..."}
          </span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 p-2 bg-rose-50 text-rose-800 rounded-lg border border-rose-100">
          <AlertCircle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
          <span className="text-[11px] leading-relaxed">{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="flex items-start gap-2 p-2 bg-emerald-50 text-emerald-800 rounded-lg border border-emerald-100 animate-fade-in">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
          <span className="text-[11px] font-semibold leading-relaxed">{successMsg}</span>
        </div>
      )}
    </div>
  );
}
