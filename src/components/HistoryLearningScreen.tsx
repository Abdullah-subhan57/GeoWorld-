import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  CopyPlus,
  Download,
  ExternalLink,
  GraduationCap,
  Library,
  Map as MapIcon,
  RotateCcw,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { HISTORICAL_SCENARIOS } from '../data/historicalScenarios';
import {
  ENCYCLOPEDIA_ENTRIES,
  HISTORY_QUIZ_QUESTIONS,
  PERIOD_COMPARISON_MATRIX,
  type QuizCategory,
  type QuizDifficulty,
} from '../data/learningEncyclopedia';
import type { HistoricalScenario } from '../data/types';
import {
  loadLearningProgressFromCloud,
  saveLearningProgressToCloud,
} from '../storage/cloudSync';
import { useGameStore } from '../store/gameStore';
import { FlagBadge } from './FlagBadge';

type LearningTab = 'encyclopedia' | 'timeline' | 'comparison' | 'sources' | 'quiz';

const LEARNING_STORAGE_KEY = 'imperia_learning_progress_v1';

interface SavedQuizStore {
  answers: Record<string, number>;
  bestPct: number;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function loadLocalQuizProgress(): SavedQuizStore {
  try {
    const raw = localStorage.getItem(LEARNING_STORAGE_KEY);
    if (!raw) return { answers: {}, bestPct: 0 };
    const parsed = JSON.parse(raw) as Partial<SavedQuizStore>;
    return {
      answers: parsed.answers && typeof parsed.answers === 'object' ? parsed.answers : {},
      bestPct: typeof parsed.bestPct === 'number' ? parsed.bestPct : 0,
    };
  } catch {
    return { answers: {}, bestPct: 0 };
  }
}

export const HistoryLearningScreen: React.FC = () => {
  const navigate = useGameStore((s) => s.navigate);
  const authUser = useGameStore((s) => s.authUser);
  const saveCustomScenario = useGameStore((s) => s.saveCustomScenario);
  const showToast = useGameStore((s) => s.showToast);

  const [tab, setTab] = useState<LearningTab>('encyclopedia');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [quizCategory, setQuizCategory] = useState<'all' | QuizCategory>('all');
  const [quizDifficulty, setQuizDifficulty] = useState<'all' | QuizDifficulty>('all');

  const initialSaved = loadLocalQuizProgress();
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>(initialSaved.answers);
  const [bestPct, setBestPct] = useState<number>(initialSaved.bestPct);
  const [certificateName, setCertificateName] = useState<string>('Sovereign Strategist');

  // Ask History AI state
  const [qaInput, setQaInput] = useState('');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaAnswer, setQaAnswer] = useState<{ question: string; answer: string; model?: string } | null>(null);
  const [qaError, setQaError] = useState<string | null>(null);

  useEffect(() => {
    if (!authUser?.uid) return;
    let active = true;
    void loadLearningProgressFromCloud(authUser.uid)
      .then((cloud) => {
        if (!active || !cloud) return;
        setBestPct((prev) => Math.max(prev, cloud.bestPct));
      })
      .catch(() => {
        // Ignore transient cloud fetch failure; local progress remains intact
      });
    return () => {
      active = false;
    };
  }, [authUser?.uid]);

  const categories = [
    'All',
    'Civilizations & Empires',
    'Historical Leaders',
    'Treaties & Organizations',
    'Geography & Logistics',
    'Science & Institutions',
  ];

  const filteredEncyclopedia =
    categoryFilter === 'All'
      ? ENCYCLOPEDIA_ENTRIES
      : ENCYCLOPEDIA_ENTRIES.filter((e) => e.category === categoryFilter);

  const filteredQuestions = HISTORY_QUIZ_QUESTIONS.filter((q) => {
    const catOk = quizCategory === 'all' || q.category === quizCategory;
    const diffOk = quizDifficulty === 'all' || q.difficulty === quizDifficulty;
    return catOk && diffOk;
  });

  const overallAnsweredCount = Object.keys(quizAnswers).length;
  const overallCorrectCount = HISTORY_QUIZ_QUESTIONS.filter(
    (q) => quizAnswers[q.id] === q.correctIndex
  ).length;
  const overallPercentage =
    overallAnsweredCount > 0 ? Math.round((overallCorrectCount / HISTORY_QUIZ_QUESTIONS.length) * 100) : 0;

  const filteredAnsweredCount = filteredQuestions.filter((q) => quizAnswers[q.id] !== undefined).length;
  const filteredCorrectCount = filteredQuestions.filter((q) => quizAnswers[q.id] === q.correctIndex).length;
  const filteredPercentage =
    filteredQuestions.length > 0 ? Math.round((filteredCorrectCount / filteredQuestions.length) * 100) : 0;

  const isCompleted =
    (filteredQuestions.length > 0 && filteredAnsweredCount === filteredQuestions.length) ||
    overallAnsweredCount >= 15;

  const recordQuizAnswer = (questionId: string, optionIndex: number) => {
    const nextAnswers = { ...quizAnswers, [questionId]: optionIndex };
    setQuizAnswers(nextAnswers);

    const nextAnsweredCount = Object.keys(nextAnswers).length;
    const nextCorrectCount = HISTORY_QUIZ_QUESTIONS.filter((q) => nextAnswers[q.id] === q.correctIndex).length;
    const nextPct = Math.round((nextCorrectCount / HISTORY_QUIZ_QUESTIONS.length) * 100);
    const nextBest = Math.max(bestPct, nextPct);
    setBestPct(nextBest);

    try {
      localStorage.setItem(
        LEARNING_STORAGE_KEY,
        JSON.stringify({ answers: nextAnswers, bestPct: nextBest } satisfies SavedQuizStore)
      );
    } catch {
      // ignore storage quota errors
    }

    if (authUser?.uid) {
      void saveLearningProgressToCloud(authUser.uid, {
        score: nextCorrectCount,
        totalAnswered: nextAnsweredCount,
        bestPct: nextBest,
        answeredIds: Object.keys(nextAnswers),
      }).catch(() => {
        // Silent fallback to local progress
      });
    }
  };

  const resetQuiz = () => {
    setQuizAnswers({});
    try {
      localStorage.setItem(
        LEARNING_STORAGE_KEY,
        JSON.stringify({ answers: {}, bestPct } satisfies SavedQuizStore)
      );
    } catch {
      // ignore
    }
  };

  const handleCloneTimelineScenario = async (scen: HistoricalScenario) => {
    const cloned: HistoricalScenario = {
      ...scen,
      id: `custom_${scen.id}_${Date.now()}`,
      empireName: `${scen.empireName} (Custom)`,
      isCustomClone: true,
      baseScenarioId: scen.id,
    };
    await saveCustomScenario(cloned);
    navigate('CAMPAIGN_SETUP', 'historical');
    showToast(`Cloned ${scen.empireName} into Custom Scenarios.`, 'success');
  };

  const handleAskHistoryAi = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || qaLoading) return;
    setQaLoading(true);
    setQaError(null);

    try {
      const res = await fetch('/api/history-qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          periodContext: categoryFilter !== 'All' ? categoryFilter : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setQaError(data?.message ?? 'History AI Q&A is temporarily unavailable.');
        return;
      }
      setQaAnswer({
        question: q,
        answer: String(data.answer ?? ''),
        model: typeof data.model === 'string' ? data.model : undefined,
      });
      setQaInput('');
    } catch {
      setQaError('Could not reach /api/history-qa.');
    } finally {
      setQaLoading(false);
    }
  };

  const downloadSvgCertificate = () => {
    const recipient = escapeXml((certificateName || 'Sovereign Strategist').trim());
    const dateLabel = escapeXml(new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }));
    const scoreLine = `${overallCorrectCount}/${HISTORY_QUIZ_QUESTIONS.length} (${overallPercentage}% Overall · ${filteredCorrectCount}/${filteredQuestions.length} Active Set)`;

    const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="820" viewBox="0 0 1200 820">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="820" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0A101B"/>
      <stop offset="50%" stop-color="#111B2E"/>
      <stop offset="100%" stop-color="#070B14"/>
    </linearGradient>
    <linearGradient id="gold" x1="120" y1="80" x2="1080" y2="740" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FDE68A"/>
      <stop offset="50%" stop-color="#F59E0B"/>
      <stop offset="100%" stop-color="#B45309"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="820" fill="url(#bg)"/>
  <rect x="36" y="36" width="1128" height="748" rx="18" fill="none" stroke="url(#gold)" stroke-width="4"/>
  <rect x="54" y="54" width="1092" height="712" rx="12" fill="none" stroke="#F59E0B" stroke-opacity="0.35" stroke-width="1.5"/>
  <text x="600" y="135" text-anchor="middle" fill="#FCD34D" font-size="18" font-family="Georgia, serif" letter-spacing="6">IMPERIA: GLOBAL STRATEGY &amp; DIPLOMACY</text>
  <text x="600" y="210" text-anchor="middle" fill="#FFFFFF" font-size="48" font-weight="700" font-family="Georgia, serif">CERTIFICATE OF MASTERY</text>
  <line x1="290" y1="240" x2="910" y2="240" stroke="url(#gold)" stroke-width="2" stroke-opacity="0.7"/>
  <text x="600" y="305" text-anchor="middle" fill="#94A3B8" font-size="20" font-family="sans-serif">THIS RECOGNITION IS AWARDED TO</text>
  <text x="600" y="395" text-anchor="middle" fill="#FDE68A" font-size="54" font-weight="700" font-family="Georgia, serif">${recipient}</text>
  <line x1="250" y1="425" x2="950" y2="425" stroke="#475569" stroke-width="1.5"/>
  <text x="600" y="490" text-anchor="middle" fill="#CBD5E1" font-size="22" font-family="sans-serif">For demonstrating excellence in World History, Capitals, Borders &amp; Grand Strategy</text>
  <text x="600" y="545" text-anchor="middle" fill="#34D399" font-size="24" font-weight="700" font-family="monospace">${escapeXml(scoreLine)}</text>
  <circle cx="600" cy="645" r="46" fill="#0F172A" stroke="url(#gold)" stroke-width="3"/>
  <path d="M600 612L608 634H631L613 647L620 669L600 656L580 669L587 647L569 634H592L600 612Z" fill="url(#gold)"/>
  <text x="230" y="695" text-anchor="middle" fill="#94A3B8" font-size="16" font-family="sans-serif">${dateLabel}</text>
  <text x="230" y="720" text-anchor="middle" fill="#F59E0B" font-size="13" font-family="sans-serif" letter-spacing="2">DATE ISSUED</text>
  <text x="970" y="695" text-anchor="middle" fill="#94A3B8" font-size="16" font-family="sans-serif">Imperia Historical Council</text>
  <text x="970" y="720" text-anchor="middle" fill="#F59E0B" font-size="13" font-family="sans-serif" letter-spacing="2">VERIFIED ARCHIVE</text>
</svg>`;

    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'imperia-mastery-certificate.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Mastery Certificate downloaded.', 'success');
  };

  return (
    <div className="w-screen h-screen bg-[#0b1019] text-[#eef2f6] flex flex-col overflow-hidden">
      <header className="px-6 py-4 bg-[#0d1420] border-b border-slate-800 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('MAIN_MENU')}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm font-medium cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
          <div>
            <h1 className="text-lg font-bold text-amber-100 flex items-center gap-2" style={{ fontFamily: 'var(--font-display)' }}>
              <GraduationCap className="w-5 h-5 text-amber-400" />
              History Learning Mode &amp; Source Library
            </h1>
            <p className="text-xs text-slate-400">
              Verified historical facts, epistemic transparency, AI tutor Q&amp;A, and interactive quizzes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-800 text-xs">
          {(
            [
              { id: 'encyclopedia', label: 'Encyclopedia', icon: BookOpen },
              { id: 'timeline', label: 'Historical Timeline', icon: Clock },
              { id: 'comparison', label: 'Period Comparison', icon: MapIcon },
              { id: 'sources', label: 'Source Library', icon: Library },
              { id: 'quiz', label: 'Knowledge Quiz', icon: GraduationCap },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 font-medium cursor-pointer transition-colors ${
                  tab === item.id ? 'bg-amber-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto wc-scroll p-6 md:p-8 max-w-6xl mx-auto w-full">
        {/* ENCYCLOPEDIA + ASK HISTORY AI */}
        {tab === 'encyclopedia' && (
          <div className="space-y-5">
            {/* Ask History AI Panel */}
            <div className="p-4 rounded-xl bg-gradient-to-br from-slate-900 to-slate-950 border border-amber-500/35 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-amber-200 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    Ask History AI Tutor
                  </h2>
                  <p className="text-xs text-slate-400">
                    Ask any question about world empires, borders, leaders, treaties, or historical logistics.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {[
                    'Why did Constantinople fall in 1453?',
                    'Explain the Peace of Westphalia borders',
                    'How did the Suez Canal shift global trade?',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={qaLoading}
                      onClick={() => void handleAskHistoryAi(prompt)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-200 cursor-pointer disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleAskHistoryAi(qaInput);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={qaInput}
                  onChange={(e) => setQaInput(e.target.value)}
                  placeholder="Ask a historical question (e.g., How did the Achaemenid Royal Road work?)..."
                  className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={qaLoading || !qaInput.trim()}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{qaLoading ? 'Researching...' : 'Ask Tutor'}</span>
                </button>
              </form>

              {qaError && (
                <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200">
                  {qaError}
                </div>
              )}

              {qaAnswer && (
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-amber-300 font-semibold">
                    <span>Question: {qaAnswer.question}</span>
                    {qaAnswer.model && <span className="text-slate-400">{qaAnswer.model}</span>}
                  </div>
                  <p className="text-slate-200 leading-relaxed whitespace-pre-line">{qaAnswer.answer}</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredEncyclopedia.map((entry) => (
                <article
                  key={entry.id}
                  className="p-5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-amber-300 font-semibold">{entry.category} · {entry.period}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        entry.epistemicTag === 'documented_fact'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {entry.epistemicTag.replace('_', ' ')}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-white">{entry.title}</h2>
                  <p className="text-xs text-slate-300 leading-relaxed">{entry.summary}</p>
                  <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-sky-200">
                    <strong>Grand Strategy Insight:</strong> {entry.strategicLesson}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>Source: {entry.sourceName}</span>
                    <a
                      href={entry.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-amber-300 hover:underline"
                    >
                      <span>Verify</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* INTERACTIVE CHRONOLOGICAL TIMELINE */}
        {tab === 'timeline' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-amber-200">Playable World History Timeline (480 BCE – 1979 CE)</h2>
                <p className="text-xs text-slate-400">
                  Every historical node includes verified provenance, confidence score, and one-click Clone &amp; Customize support.
                </p>
              </div>
              <button
                onClick={() => navigate('CAMPAIGN_SETUP', 'historical')}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
              >
                Launch Historical Scenario
              </button>
            </div>

            <div className="space-y-3">
              {HISTORICAL_SCENARIOS.map((scen) => (
                <div
                  key={scen.id}
                  className="p-4 rounded-xl bg-slate-900/75 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <FlagBadge flag={scen.banner} className="w-12 h-8 mt-1 shrink-0" />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-amber-300">{scen.yearLabel}</span>
                        <span className="text-slate-500">·</span>
                        <span className="text-slate-300">{scen.eraLabel}</span>
                        <span className="text-slate-500">·</span>
                        <span className="text-emerald-300 tabular-nums">Data Completeness {scen.dataCompletenessPct}%</span>
                      </div>
                      <h3 className="text-base font-bold text-white">{scen.empireName}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{scen.territoryDescription}</p>
                      <div className="text-[11px] text-slate-400">
                        Capital: <strong className="text-slate-200">{scen.capital}</strong> · Leader: {scen.leader.name} ·{' '}
                        {scen.governmentStructure}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCloneTimelineScenario(scen)}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-amber-200 flex items-center gap-1.5 shrink-0 cursor-pointer self-start md:self-center"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>Clone &amp; Customize</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PERIOD COMPARISON MATRIX */}
        {tab === 'comparison' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
              <h2 className="text-sm font-bold text-amber-200">Comparative Civilizations Matrix</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Compare how governance, logistics, economics, and military doctrine evolved from the Bronze Age to the modern era.
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/60">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-amber-300 uppercase text-[11px]">
                  <tr>
                    <th className="p-3.5">Era</th>
                    <th className="p-3.5">Years</th>
                    <th className="p-3.5">Governance</th>
                    <th className="p-3.5">Economy</th>
                    <th className="p-3.5">Logistics</th>
                    <th className="p-3.5">Military Doctrine</th>
                    <th className="p-3.5">Record Confidence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {PERIOD_COMPARISON_MATRIX.map((row) => (
                    <tr key={row.era} className="hover:bg-slate-800/40">
                      <td className="p-3.5 font-semibold text-white">{row.era}</td>
                      <td className="p-3.5 text-amber-200 whitespace-nowrap">{row.years}</td>
                      <td className="p-3.5 text-slate-300">{row.governance}</td>
                      <td className="p-3.5 text-slate-300">{row.economy}</td>
                      <td className="p-3.5 text-slate-300">{row.logistics}</td>
                      <td className="p-3.5 text-slate-300">{row.militaryDoctrine}</td>
                      <td className="p-3.5 text-emerald-300">{row.dataConfidence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SOURCE LIBRARY */}
        {tab === 'sources' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
              <h2 className="text-sm font-bold text-amber-200">Historical &amp; Statistical Source Library</h2>
              <p className="text-xs text-slate-300">
                IMPERIA strictly separates primary-source consensus, estimated historical figures, contested claims, and simulated alternate-history timelines.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {HISTORICAL_SCENARIOS.map((scen) => (
                <div key={scen.id} className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{scen.empireName} ({scen.yearLabel})</span>
                    <span className="text-emerald-300 capitalize">Confidence: {scen.provenance.confidence}</span>
                  </div>
                  <div className="text-slate-300">Primary Archive: {scen.provenance.sourceName}</div>
                  {scen.contestedClaims && scen.contestedClaims.length > 0 && (
                    <div className="p-2 rounded bg-amber-950/40 border border-amber-500/30 text-amber-200 text-[11px]">
                      Disputed / Uncertain Record: {scen.contestedClaims[0]}
                    </div>
                  )}
                  <a
                    href={scen.provenance.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-amber-300 hover:underline"
                  >
                    <span>Open External Reference</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* EDUCATIONAL QUIZ & CERTIFICATE OF MASTERY */}
        {tab === 'quiz' && (
          <div className="space-y-5 max-w-3xl mx-auto">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-bold text-amber-200">Geopolitical &amp; Historical Master Quiz</h2>
                  <p className="text-xs text-slate-400">
                    Overall: <strong className="text-white tabular-nums">{overallCorrectCount}/{HISTORY_QUIZ_QUESTIONS.length}</strong> ({overallAnsweredCount} answered · {overallPercentage}% · Best {bestPct}%)
                    {authUser && <span className="text-emerald-300 ml-2">· Synced to Cloud</span>}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={certificateName}
                    onChange={(e) => setCertificateName(e.target.value)}
                    placeholder="Your Name for Certificate..."
                    className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
                  />
                  <button
                    onClick={resetQuiz}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                </div>
              </div>

              {/* Category & Difficulty Filters */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-[11px]">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-slate-400 mr-1">Topic:</span>
                  {(
                    [
                      { id: 'all', label: 'All Topics' },
                      { id: 'capitals', label: 'Capitals' },
                      { id: 'countries', label: 'Countries' },
                      { id: 'leaders', label: 'Leaders' },
                      { id: 'borders', label: 'Borders' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setQuizCategory(item.id)}
                      className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                        quizCategory === item.id
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-slate-400 mr-1">Difficulty:</span>
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'easy', label: 'Easy' },
                      { id: 'hard', label: 'Hard' },
                      { id: 'expert', label: 'Expert' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      onClick={() => setQuizDifficulty(item.id)}
                      className={`px-2.5 py-1 rounded-lg font-medium cursor-pointer ${
                        quizDifficulty === item.id
                          ? 'bg-sky-400 text-slate-950 font-semibold'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {isCompleted && (
              <div className="p-6 rounded-2xl bg-gradient-to-br from-amber-950/80 via-slate-900 to-slate-950 border-2 border-amber-400/70 text-center space-y-3 shadow-2xl">
                <GraduationCap className="w-12 h-12 text-amber-400 mx-auto" />
                <div className="text-xs uppercase tracking-widest text-amber-300 font-bold">Certificate of Mastery</div>
                <div className="text-xl font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                  {certificateName || 'Sovereign Strategist'}
                </div>
                <p className="text-xs text-slate-300 max-w-lg mx-auto leading-relaxed">
                  Has demonstrated command of IMPERIA Global Strategy &amp; World History ({filteredCorrectCount}/{filteredQuestions.length} in current module · {filteredPercentage}%).
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    onClick={downloadSvgCertificate}
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Certificate (SVG)</span>
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-semibold cursor-pointer"
                  >
                    Print Certificate
                  </button>
                </div>
              </div>
            )}

            {filteredQuestions.map((q, idx) => {
              const chosen = quizAnswers[q.id];
              const hasAnswered = chosen !== undefined;
              return (
                <div key={q.id} className="p-5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-amber-300 font-semibold">
                      Question {idx + 1} · {q.period}
                    </span>
                    <div className="flex items-center gap-1.5 uppercase text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-300">
                        {q.category}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-semibold ${
                          q.difficulty === 'expert'
                            ? 'bg-rose-500/20 text-rose-300'
                            : q.difficulty === 'hard'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {q.difficulty}
                      </span>
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-white">{q.question}</div>
                  <div className="grid grid-cols-1 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const isSelected = chosen === optIdx;
                      const isCorrect = optIdx === q.correctIndex;
                      let btnStyle = 'bg-slate-950 border-slate-800 text-slate-200 hover:border-slate-600';
                      if (hasAnswered) {
                        if (isCorrect) btnStyle = 'bg-emerald-950/60 border-emerald-500 text-emerald-200';
                        else if (isSelected) btnStyle = 'bg-rose-950/60 border-rose-500 text-rose-200';
                      }
                      return (
                        <button
                          key={optIdx}
                          onClick={() => recordQuizAnswer(q.id, optIdx)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 cursor-pointer ${btnStyle}`}
                        >
                          <span>{opt}</span>
                          {hasAnswered && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                          {hasAnswered && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {hasAnswered && (
                    <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1">
                      <div>{q.explanation}</div>
                      <div className="text-[11px] text-slate-500">Source: {q.sourceName}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
