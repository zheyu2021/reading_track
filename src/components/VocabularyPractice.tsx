import React, { useState } from "react";
import { BookOpen, AlertCircle, RefreshCw, GraduationCap, Award, Check, X, Sparkles, ExternalLink } from "lucide-react";

export interface VocabularyItem {
  word: string;
  pinyinOrPhonetic: string;
}

export interface VocabQuizQuestion {
  word: string;
  questionText: string;
  options?: string[]; // Kept optional for backward compatibility
  correctAnswer: string;
}

interface VocabularyPracticeProps {
  vocabulary: VocabularyItem[];
  vocabQuiz: VocabQuizQuestion[];
  language: "en" | "zh";
}

export function VocabularyQuiz({ vocabulary = [], vocabQuiz = [], language }: VocabularyPracticeProps) {
  // Keyed by the index of the question in vocabQuiz
  const [selections, setSelections] = useState<{ [qIdx: number]: string }>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);

  const totalQuestions = vocabQuiz.length;
  const answeredCount = Object.keys(selections).filter(key => selections[Number(key)]?.trim().length > 0).length;

  const isAnswerCorrect = (userAns: string | undefined, correctAns: string) => {
    if (!userAns) return false;
    return userAns.trim().toLowerCase() === correctAns.trim().toLowerCase();
  };

  // Calculate statistics when submitted
  let correctCount = 0;
  if (isSubmitted) {
    vocabQuiz.forEach((q, idx) => {
      if (isAnswerCorrect(selections[idx], q.correctAnswer)) {
        correctCount++;
      }
    });
  }

  const scorePercentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  const handleOptionSelect = (qIdx: number, val: string) => {
    if (isSubmitted) return;
    setSelections((prev) => ({
      ...prev,
      [qIdx]: val,
    }));
  };

  const handleSubmit = () => {
    if (answeredCount < totalQuestions) {
      const proceed = window.confirm(
        language === "zh"
          ? `你还有 ${totalQuestions - answeredCount} 题未答，确定要现在提交评估吗？`
          : `You have ${totalQuestions - answeredCount} unanswered questions. Do you want to submit anyway?`
      );
      if (!proceed) return;
    }
    setIsSubmitted(true);
  };

  const handleReset = () => {
    setSelections({});
    setIsSubmitted(false);
    setSessionKey((prev) => prev + 1);
  };

  // Helper to render sentence with interactive blank slot(s)
  const renderInteractiveSentence = (text: string, selectedValue: string | undefined, isCorrect: boolean, correctAnswer: string, qIdx: number) => {
    const blankRegex = /_{2,}/g;
    const hasBlank = blankRegex.test(text);

    const inputElement = (
      <input
        type="text"
        disabled={isSubmitted}
        value={selectedValue || ""}
        onChange={(e) => handleOptionSelect(qIdx, e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
        placeholder={language === "zh" ? "输入答案..." : "Type word..."}
        className={`inline-block px-3 py-1 text-xs font-bold transition-all border rounded-lg shadow-2xs focus:outline-hidden text-center focus:ring-2 focus:ring-indigo-100 ${
          isSubmitted
            ? isCorrect
              ? "bg-emerald-50 border-emerald-300 text-emerald-800"
              : "bg-rose-50 border-rose-300 text-rose-800"
            : selectedValue
              ? "bg-indigo-50/50 border-indigo-200 text-indigo-900 focus:bg-white focus:border-indigo-400"
              : "bg-slate-50 border-slate-300 text-slate-700 placeholder-slate-400 focus:bg-white focus:border-indigo-400"
        }`}
        style={{ width: "130px" }}
      />
    );
    
    if (!hasBlank) {
      return (
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 leading-relaxed text-slate-800 text-[13px] font-sans font-medium">
          <span>{text}</span>
          {inputElement}
        </div>
      );
    }
    
    const parts = text.split(blankRegex);
    return (
      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 leading-relaxed text-slate-800 text-[13px] font-sans font-medium">
        {parts.map((part, index) => {
          if (index === parts.length - 1) {
            return <span key={index}>{part}</span>;
          }
          return (
            <React.Fragment key={index}>
              <span>{part}</span>
              {inputElement}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in" key={sessionKey}>
      {/* SECTION 1: Extracted Vocabulary list */}
      {vocabulary.length > 0 && (
        <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2.5">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <h4 className="text-xs font-bold text-slate-800 font-sans">
              {language === "zh" ? "📋 核心生词词汇库 (Word Bank)" : "📋 Core Word Bank"}
            </h4>
            <span className="text-[9px] text-slate-500 font-medium">
              ({language === "zh" ? "点击可在谷歌搜索释义" : "Click to view search definition"})
            </span>
          </div>

          {/* Grid of core vocabulary pills */}
          <div className="flex flex-wrap gap-2">
            {vocabulary.map((v, idx) => (
              <a
                key={idx}
                href={`https://www.google.com/search?q=${encodeURIComponent(v.word + " 意思 解释")}`}
                target="_blank"
                rel="noreferrer"
                title={language === "zh" ? "在谷歌搜索此词汇" : "Search this word on Google"}
                className="inline-flex items-center gap-1.5 bg-white border border-slate-200 hover:border-indigo-300 hover:text-indigo-700 px-3 py-1.5 rounded-lg text-xs text-slate-700 font-sans transition-all shadow-3xs group cursor-pointer"
              >
                <span className="font-bold">{v.word}</span>
                {v.pinyinOrPhonetic && (
                  <span className="text-[10px] text-slate-400 font-mono font-medium group-hover:text-indigo-500">
                    [{v.pinyinOrPhonetic}]
                  </span>
                )}
                <ExternalLink className="w-2.5 h-2.5 text-slate-300 group-hover:text-indigo-400 transition-colors" />
              </a>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 2: Vocabulary Quiz (generated in advance) */}
      {vocabQuiz.length > 0 ? (
        <div className="space-y-4">
          {/* Header Stats Block */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-3xs">
            <div className="flex items-center gap-2.5">
              <GraduationCap className="w-5 h-5 text-indigo-600 animate-pulse" />
              <div className="text-left">
                <h4 className="text-xs font-bold text-slate-800 font-sans">
                  {language === "zh" ? "🎯 核心词汇选词填空自测" : "🎯 Core Vocabulary Cloze Test"}
                </h4>
                <p className="text-[10px] text-slate-500">
                  {language === "zh" 
                    ? "请参考上方的词汇库，在每题句子的空格中输入最合适的生词。" 
                    : "Refer to the word bank above and type the most appropriate vocabulary word in each sentence blank."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {isSubmitted ? (
                <div className="text-right">
                  <div className="text-xs font-bold text-slate-800 font-mono">
                    {language === "zh" ? "答对" : "Correct"}: {correctCount} / {totalQuestions}
                  </div>
                  <div className={`text-[10px] font-bold font-mono ${scorePercentage >= 80 ? "text-emerald-600" : scorePercentage >= 50 ? "text-amber-600" : "text-rose-600"}`}>
                    {language === "zh" ? "正确率" : "Accuracy"}: {scorePercentage}%
                  </div>
                </div>
              ) : (
                <div className="text-right">
                  <div className="text-xs font-bold text-slate-600 font-mono">
                    {language === "zh" ? "进度" : "Progress"}: {answeredCount} / {totalQuestions}
                  </div>
                  <span className="text-[10px] text-slate-400 italic">
                    {language === "zh" ? "待提交" : "Ready to submit"}
                  </span>
                </div>
              )}

              {isSubmitted && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-indigo-50 border border-indigo-200 hover:border-indigo-300 text-indigo-700 hover:text-indigo-800 rounded-lg text-[10px] font-bold shadow-3xs transition-all cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  {language === "zh" ? "重新测试" : "Retry"}
                </button>
              )}
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-500 ${isSubmitted ? (scorePercentage >= 80 ? "bg-emerald-500" : scorePercentage >= 50 ? "bg-amber-500" : "bg-rose-500") : "bg-indigo-500"}`} 
              style={{ width: `${isSubmitted ? (correctCount / totalQuestions) * 100 : (answeredCount / totalQuestions) * 100}%` }}
            />
          </div>

          {/* List of quiz questions */}
          <div className="space-y-4">
            {vocabQuiz.map((quiz, qIdx) => {
              const selectedValue = selections[qIdx];
              const isCorrect = isAnswerCorrect(selectedValue, quiz.correctAnswer);
              const hasError = isSubmitted && !isCorrect;

              return (
                <div 
                  key={qIdx}
                  className={`border rounded-xl p-4 transition-all duration-300 bg-white ${
                    isSubmitted
                      ? isCorrect
                        ? "border-emerald-200 bg-emerald-50/10 shadow-3xs"
                        : "border-rose-200 bg-rose-50/10 shadow-3xs"
                      : selectedValue
                        ? "border-indigo-200 shadow-3xs"
                        : "border-slate-200"
                  }`}
                >
                  {/* Question header and sentence */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 w-full">
                      <span className="inline-block text-[10px] font-mono font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded mb-1">
                        Q{qIdx + 1}
                      </span>
                      {renderInteractiveSentence(quiz.questionText, selectedValue, isCorrect, quiz.correctAnswer, qIdx)}
                    </div>

                    {isSubmitted && (
                      <span className={`flex-shrink-0 flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full h-fit ${
                        isCorrect ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                      }`}>
                        {isCorrect ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            {language === "zh" ? "正确" : "Correct"}
                          </>
                        ) : (
                          <>
                            <X className="w-3 h-3 text-rose-600" />
                            {language === "zh" ? "错误" : "Incorrect"}
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {/* Explanatory feedback row */}
                  {hasError && (
                    <div className="mt-2.5 pt-2 border-t border-rose-100 text-[10px] text-rose-700 font-sans flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-500 flex-shrink-0" />
                      <span>
                        {language === "zh" 
                          ? `正确答案是【${quiz.correctAnswer}】。` 
                          : `The correct vocabulary word is "${quiz.correctAnswer}".`}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Action Row */}
          {!isSubmitted && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleSubmit}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs hover:shadow-md transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-white/90" />
                {language === "zh" ? "提交词汇自测评估" : "Submit Vocabulary Assessment"}
              </button>
            </div>
          )}

          {/* Completion Trophy Card */}
          {isSubmitted && (
            <div className={`border rounded-xl p-5 text-center mt-6 animate-fade-in ${
              scorePercentage >= 80 
                ? "bg-emerald-50/50 border-emerald-200/60" 
                : scorePercentage >= 50 
                  ? "bg-amber-50/40 border-amber-200/60" 
                  : "bg-rose-50/40 border-rose-200/60"
            }`}>
              <Award className={`w-12 h-12 mx-auto mb-2 animate-bounce-slow ${
                scorePercentage >= 80 ? "text-emerald-600" : scorePercentage >= 50 ? "text-amber-500" : "text-rose-500"
              }`} />
              <h4 className="text-sm font-bold text-slate-800 font-sans mb-1">
                {language === "zh" 
                  ? `🎉 词汇评估完成：${correctCount} / ${totalQuestions} 答对 (${scorePercentage}%)` 
                  : `🎉 Quiz Completed: ${correctCount} / ${totalQuestions} Correct (${scorePercentage}%)`}
              </h4>
              <p className="text-[11px] text-slate-600 max-w-md mx-auto leading-relaxed">
                {language === "zh"
                  ? scorePercentage >= 80
                    ? "极棒的词汇掌控力！你已完美理解并掌握了本文提取的所有高级核心词语！"
                    : scorePercentage >= 50
                      ? "表现不错，但对个别词汇的语境理解还有提升空间。建议双击上方词汇了解详细用法。"
                      : "建议重新仔细研读一下原文，或者点击上方的生词卡在谷歌查询深入的意思与例句后再试一次！"
                  : scorePercentage >= 80
                    ? "Exceptional performance! You have a wonderful grasp of the vocabulary extracted from this article!"
                    : scorePercentage >= 50
                      ? "Good effort! Some vocabulary nuances can be polished further. Try reviewing the word context."
                      : "We recommend reviewing the article context and looking up the words on the web before trying again."}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl bg-slate-50/50 text-slate-400 text-xs">
          {language === "zh" ? "没有词汇测试题目。" : "No vocabulary quiz questions available."}
        </div>
      )}
    </div>
  );
}
