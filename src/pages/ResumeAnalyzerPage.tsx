import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileSearch, PhoneCall, Upload } from 'lucide-react';
import { AppLayout } from '../components/AppLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch, getAuthToken } from '../lib/firebase.ts';

interface ResumeAnalysisItem {
  id: number;
  targetRole: string;
  checklistScore: number;
  identifiedSkills: string[];
  identifiedProjects: string[];
  identifiedExperience: string[];
  missingSkills: string[];
  suggestions: string[];
  generatedQuestions: string[];
  projectQuestions: string[];
  createdAt: string;
}

export function ResumeAnalyzerPage() {
  const { profile, pushToast } = useAuth();
  const [targetRole, setTargetRole] = useState(
    profile?.preferredJobRole || 'Full Stack Developer',
  );
  const [file, setFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analyses, setAnalyses] = useState<ResumeAnalysisItem[]>([]);
  const [active, setActive] = useState<ResumeAnalysisItem | null>(null);

  useEffect(() => {
    authFetch('/api/resume/history')
      .then((r) => r.json())
      .then((d) => {
        const list = d.analyses || [];
        setAnalyses(list);
        if (list[0]) setActive(list[0]);
      });
  }, []);

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && !resumeText.trim()) {
      pushToast({
        type: 'error',
        title: 'Resume required',
        message: 'Upload a PDF file or paste your resume text.',
      });
      return;
    }

    setAnalyzing(true);
    try {
      const token = await getAuthToken();
      const formData = new FormData();
      formData.append('targetRole', targetRole);
      if (file) {
        formData.append('resume', file);
      } else {
        formData.append('resumeText', resumeText);
      }

      const res = await fetch('/api/resume/analyze', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Resume analysis failed');

      setAnalyses((prev) => [data.analysis, ...prev]);
      setActive(data.analysis);
      pushToast({ type: 'success', title: 'Resume analyzed successfully' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Analysis failed',
        message: err instanceof Error ? err.message : 'Could not parse resume.',
      });
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <AppLayout
      title="AI Resume Analyzer"
      breadcrumb="Explainable Readiness Checklist & Tailored Interview Questions"
      backTo="/dashboard"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 space-y-5 h-fit"
        >
          <div>
            <h2 className="font-display text-lg font-bold">Upload Your Resume</h2>
            <p className="text-xs text-[#94A3B8] mt-1">
              Note: The readiness score is an explainable checklist based on role alignment—not a
              proprietary employer ATS score.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
              Target job role
            </label>
            <input
              type="text"
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
              PDF Resume Upload (max 5MB)
            </label>
            <label className="flex flex-col items-center justify-center p-5 rounded-xl border border-dashed border-white/[0.16] bg-[#080B14] hover:border-[#8B5CF6] cursor-pointer transition-colors text-center">
              <Upload className="w-5 h-5 text-[#22D3EE] mb-2" />
              <span className="text-xs font-medium text-[#F8FAFC]">
                {file ? file.name : 'Choose PDF or TXT resume'}
              </span>
              <input
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
              Or paste resume text directly
            </label>
            <textarea
              rows={5}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste skills, projects, internships, and education..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={analyzing}
            className="w-full py-2.5 px-4 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold"
          >
            {analyzing ? 'Extracting & Analyzing...' : 'Analyze Resume'}
          </button>

          {analyses.length > 0 && (
            <div className="pt-4 border-t border-white/[0.08]">
              <p className="text-xs font-medium text-[#94A3B8] mb-2">Previous Scans</p>
              <div className="space-y-1.5">
                {analyses.slice(0, 5).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setActive(a)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between ${
                      active?.id === a.id
                        ? 'bg-[#8B5CF6]/20 text-white'
                        : 'bg-[#080B14] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <span className="truncate">{a.targetRole}</span>
                    <span className="font-mono text-[#22D3EE] tabular-nums">
                      {a.checklistScore}%
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>

        <div className="lg:col-span-7 space-y-5">
          {!active ? (
            <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-10 text-center">
              <FileSearch className="w-8 h-8 text-[#22D3EE] mx-auto mb-3" />
              <h3 className="font-display text-lg font-semibold">No Resume Analyzed Yet</h3>
              <p className="text-sm text-[#94A3B8] mt-1">
                Upload a PDF or paste your resume to see missing skills, checklist score, and
                tailored interview questions.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 flex items-center justify-between">
                <div>
                  <p className="text-xs text-[#94A3B8]">Explainable Readiness Checklist</p>
                  <h3 className="font-display text-xl font-bold mt-1">{active.targetRole}</h3>
                </div>
                <div className="text-right">
                  <p className="font-mono text-3xl font-bold text-[#22D3EE] tabular-nums">
                    {active.checklistScore}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5">
                  <h4 className="font-display font-semibold text-sm text-[#22C55E] mb-2">
                    Identified Skills
                  </h4>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {active.identifiedSkills.join(' · ') || 'None detected'}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5">
                  <h4 className="font-display font-semibold text-sm text-[#F59E0B] mb-2">
                    Missing / Recommended Skills
                  </h4>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {active.missingSkills.join(' · ') || 'Strong alignment'}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5 space-y-3">
                <h4 className="font-display font-semibold text-sm">Improvement Suggestions</h4>
                <ul className="space-y-1.5 text-xs text-[#CBD5E1]">
                  {active.suggestions.map((s) => (
                    <li key={s}>· {s}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-semibold text-sm text-[#22D3EE]">
                    Resume-Based Interview Questions
                  </h4>
                  <Link
                    to="/interview/setup"
                    className="inline-flex items-center gap-1.5 text-xs text-[#22D3EE] hover:underline"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    Start Live Voice Interview
                  </Link>
                </div>
                <ol className="space-y-2.5 text-xs text-[#CBD5E1]">
                  {active.generatedQuestions.map((q, i) => (
                    <li key={q} className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {i + 1}. {q}
                      </span>
                      <Link
                        to={`/tutor?category=${encodeURIComponent('Interview Communication')}&topic=${encodeURIComponent(q.slice(0, 140))}&autostart=1`}
                        className="inline-flex items-center gap-1 text-[11px] text-[#8B5CF6] hover:text-white shrink-0"
                      >
                        <PhoneCall className="w-3 h-3" />
                        Practice Aloud
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-5 space-y-3">
                <h4 className="font-display font-semibold text-sm text-[#8B5CF6]">
                  Project Explanation Practice Questions
                </h4>
                <ol className="space-y-2.5 text-xs text-[#CBD5E1]">
                  {active.projectQuestions.map((q, i) => (
                    <li key={q} className="flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {i + 1}. {q}
                      </span>
                      <Link
                        to={`/tutor?category=${encodeURIComponent('Interview Communication')}&topic=${encodeURIComponent(q.slice(0, 140))}&autostart=1`}
                        className="inline-flex items-center gap-1 text-[11px] text-[#22D3EE] hover:text-white shrink-0"
                      >
                        <PhoneCall className="w-3 h-3" />
                        Practice Aloud
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            </>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
