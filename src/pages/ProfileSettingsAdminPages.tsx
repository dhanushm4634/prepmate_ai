import React, { useEffect, useState } from 'react';
import { Shield, Trash2 } from 'lucide-react';
import { AppLayout } from '../components/AppLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { authFetch, resendVerificationEmail } from '../lib/firebase.ts';

export function ProfilePage() {
  const { dbUser, profile, skills, refreshUser, pushToast } = useAuth();
  const [fullName, setFullName] = useState(dbUser?.fullName || '');
  const [collegeName, setCollegeName] = useState(profile?.collegeName || '');
  const [degree, setDegree] = useState(profile?.degree || 'B.Tech / B.E.');
  const [graduationYear, setGraduationYear] = useState(profile?.graduationYear || 2027);
  const [careerGoal, setCareerGoal] = useState(profile?.careerGoal || 'Software Development');
  const [preferredJobRole, setPreferredJobRole] = useState(
    profile?.preferredJobRole || 'Full Stack Developer',
  );
  const [englishProficiency, setEnglishProficiency] = useState(
    profile?.englishProficiency || 'Intermediate',
  );
  const [bio, setBio] = useState(profile?.bio || '');
  const [skillsText, setSkillsText] = useState(skills.map((s) => s.skillName).join(', '));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(dbUser?.fullName || '');
    setCollegeName(profile?.collegeName || '');
    setDegree(profile?.degree || 'B.Tech / B.E.');
    setGraduationYear(profile?.graduationYear || 2027);
    setCareerGoal(profile?.careerGoal || 'Software Development');
    setPreferredJobRole(profile?.preferredJobRole || 'Full Stack Developer');
    setEnglishProficiency(profile?.englishProficiency || 'Intermediate');
    setBio(profile?.bio || '');
    setSkillsText(skills.map((s) => s.skillName).join(', '));
  }, [dbUser, profile, skills]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          collegeName,
          degree,
          graduationYear: Number(graduationYear),
          careerGoal,
          preferredJobRole,
          englishProficiency,
          bio,
          skills: skillsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) throw new Error('Update failed');
      await refreshUser();
      pushToast({ type: 'success', title: 'Profile updated' });
    } catch {
      pushToast({ type: 'error', title: 'Could not update profile' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title="User Profile"
      breadcrumb="Education, Skills & Career Preferences"
      backTo="/dashboard"
    >
      <form
        onSubmit={handleSave}
        className="max-w-3xl rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Full name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Email</label>
            <input
              type="text"
              disabled
              value={dbUser?.email || ''}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14]/60 border border-white/[0.06] text-sm text-[#94A3B8]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">College name</label>
            <input
              type="text"
              value={collegeName}
              onChange={(e) => setCollegeName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Degree</label>
            <input
              type="text"
              value={degree}
              onChange={(e) => setDegree(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              Graduation year
            </label>
            <input
              type="number"
              value={graduationYear}
              onChange={(e) => setGraduationYear(Number(e.target.value))}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">Career goal</label>
            <input
              type="text"
              value={careerGoal}
              onChange={(e) => setCareerGoal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              Preferred job role
            </label>
            <input
              type="text"
              value={preferredJobRole}
              onChange={(e) => setPreferredJobRole(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              English proficiency
            </label>
            <select
              value={englishProficiency}
              onChange={(e) => setEnglishProficiency(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            >
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Upper Intermediate">Upper Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              Technical skills (comma separated)
            </label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">About / Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold"
        >
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </AppLayout>
  );
}

export function SettingsPage() {
  const { firebaseUser, profile, refreshUser, pushToast } = useAuth();
  const [voice, setVoice] = useState(profile?.voicePreference || 'Kore');
  const [dailyReminder, setDailyReminder] = useState(
    profile?.notificationPrefs?.dailyReminder ?? true,
  );
  const [gdInvites, setGdInvites] = useState(profile?.notificationPrefs?.gdInvites ?? true);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          voicePreference: voice,
          notificationPrefs: { dailyReminder, gdInvites, interviewReports: true },
        }),
      });
      await refreshUser();
      pushToast({ type: 'success', title: 'Preferences saved' });
    } finally {
      setSaving(false);
    }
  };

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackMsg.trim()) return;
    await authFetch('/api/auth/feedback', {
      method: 'POST',
      body: JSON.stringify({ category: 'Platform Feedback', message: feedbackMsg }),
    });
    setFeedbackMsg('');
    pushToast({ type: 'success', title: 'Thank you for your feedback!' });
  };

  return (
    <AppLayout title="Settings" breadcrumb="Voice, Notifications & Account" backTo="/dashboard">
      <div className="max-w-3xl space-y-6">
        <form
          onSubmit={saveSettings}
          className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 space-y-4"
        >
          <h3 className="font-display font-semibold text-base">AI Voice &amp; Notifications</h3>
          <div>
            <label className="block text-xs font-medium text-[#CBD5E1] mb-1">
              Preferred AI Tutor Voice
            </label>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="w-full max-w-xs px-3.5 py-2.5 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
            >
              <option value="Kore">Kore (Warm &amp; Clear)</option>
              <option value="Puck">Puck (Energetic)</option>
              <option value="Charon">Charon (Formal Interviewer)</option>
              <option value="Zephyr">Zephyr (Calm Mentor)</option>
              <option value="Fenrir">Fenrir (Deep)</option>
            </select>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#CBD5E1]">
            <input
              type="checkbox"
              checked={dailyReminder}
              onChange={(e) => setDailyReminder(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
            Daily Placement Challenge reminders
          </label>
          <label className="flex items-center gap-2.5 text-sm text-[#CBD5E1]">
            <input
              type="checkbox"
              checked={gdInvites}
              onChange={(e) => setGdInvites(e.target.checked)}
              className="accent-[#8B5CF6]"
            />
            Friend Group Discussion invitations
          </label>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-[#8B5CF6] text-white text-sm font-medium"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </form>

        <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 space-y-3">
          <h3 className="font-display font-semibold text-base">Account Verification</h3>
          <p className="text-xs text-[#94A3B8]">
            Email status:{' '}
            <span className="text-[#22D3EE]">
              {firebaseUser?.emailVerified ? 'Verified' : 'Pending verification'}
            </span>
          </p>
          {!firebaseUser?.emailVerified && (
            <button
              type="button"
              onClick={async () => {
                await resendVerificationEmail();
                pushToast({ type: 'success', title: 'Verification email sent' });
              }}
              className="px-4 py-2 rounded-lg bg-white/[0.08] text-xs font-medium"
            >
              Resend Verification Email
            </button>
          )}
        </div>

        <form
          onSubmit={submitFeedback}
          className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 space-y-3"
        >
          <h3 className="font-display font-semibold text-base">Send Platform Feedback</h3>
          <textarea
            rows={3}
            value={feedbackMsg}
            onChange={(e) => setFeedbackMsg(e.target.value)}
            placeholder="Share a suggestion or report an issue..."
            className="w-full p-3 rounded-lg bg-[#080B14] border border-white/[0.1] text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium"
          >
            Submit Feedback
          </button>
        </form>
      </div>
    </AppLayout>
  );
}

export function AdminDashboardPage() {
  const { pushToast } = useAuth();
  const [data, setData] = useState<{
    users: Array<{ id: number; fullName: string; email: string; role: string }>;
    questions: Array<{ id: number; domain: string; jobRole: string; difficulty: string; questionText: string }>;
    prompts: Array<{ agentKey: string; agentName: string; systemPrompt: string }>;
    feedback: Array<{ id: number; category: string; message: string; createdAt: string }>;
    metrics: { englishCount: number; interviewCount: number; gdCount: number; resumeCount: number };
  } | null>(null);
  const [tab, setTab] = useState<'overview' | 'questions' | 'users' | 'prompts'>('overview');

  // New question form
  const [domain, setDomain] = useState('Python');
  const [jobRole, setJobRole] = useState('Python Developer');
  const [difficulty, setDifficulty] = useState('Medium');
  const [questionText, setQuestionText] = useState('');
  const [detailedExplanation, setDetailedExplanation] = useState('');

  const loadAdmin = () => {
    authFetch('/api/admin/overview')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setData(d);
      });
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const addQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/questions', {
      method: 'POST',
      body: JSON.stringify({ domain, jobRole, difficulty, questionText, detailedExplanation }),
    });
    if (res.ok) {
      setQuestionText('');
      setDetailedExplanation('');
      loadAdmin();
      pushToast({ type: 'success', title: 'Question added to bank' });
    }
  };

  const deleteQuestion = async (id: number) => {
    await authFetch(`/api/admin/questions/${id}`, { method: 'DELETE' });
    loadAdmin();
  };

  const toggleRole = async (id: number, curr: string) => {
    await authFetch(`/api/admin/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role: curr === 'admin' ? 'student' : 'admin' }),
    });
    loadAdmin();
  };

  const savePrompt = async (agentKey: string, systemPrompt: string) => {
    const res = await authFetch(`/api/admin/prompts/${agentKey}`, {
      method: 'PUT',
      body: JSON.stringify({ systemPrompt }),
    });
    if (res.ok) pushToast({ type: 'success', title: 'AI Prompt updated' });
  };

  return (
    <AppLayout
      title="Admin Dashboard"
      breadcrumb="Platform Governance & Question Bank"
      backTo="/dashboard"
    >
      <div className="mb-6 flex flex-wrap items-center gap-1 p-1 bg-[#121A2B] border border-white/[0.08] rounded-lg w-fit">
        {(['overview', 'questions', 'users', 'prompts'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
              tab === t ? 'bg-[#8B5CF6] text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {!data ? (
        <p className="text-sm text-[#94A3B8]">Loading admin console...</p>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
                  <p className="text-xs text-[#94A3B8]">Total Users</p>
                  <p className="font-mono text-2xl font-bold mt-1 tabular-nums">
                    {data.users.length}
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
                  <p className="text-xs text-[#94A3B8]">English Sessions</p>
                  <p className="font-mono text-2xl font-bold mt-1 tabular-nums">
                    {data.metrics.englishCount}
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
                  <p className="text-xs text-[#94A3B8]">Mock Interviews</p>
                  <p className="font-mono text-2xl font-bold mt-1 tabular-nums">
                    {data.metrics.interviewCount}
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-[#121A2B] border border-white/[0.08]">
                  <p className="text-xs text-[#94A3B8]">Curated Questions</p>
                  <p className="font-mono text-2xl font-bold mt-1 tabular-nums">
                    {data.questions.length}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6">
                <h3 className="font-display font-semibold text-base mb-3">Student Feedback</h3>
                {data.feedback.length === 0 ? (
                  <p className="text-xs text-[#94A3B8]">No feedback submitted yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.feedback.map((f) => (
                      <div key={f.id} className="p-3 rounded-lg bg-[#080B14] text-xs">
                        <p className="text-[#22D3EE]">{f.category}</p>
                        <p className="text-[#F8FAFC] mt-1">{f.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'questions' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={addQuestion}
                className="lg:col-span-5 rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 space-y-4 h-fit"
              >
                <h3 className="font-display font-semibold text-base">Add Curated Question</h3>
                <input
                  type="text"
                  required
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder="Domain (e.g. Cybersecurity)"
                  className="w-full px-3 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs"
                />
                <input
                  type="text"
                  required
                  value={jobRole}
                  onChange={(e) => setJobRole(e.target.value)}
                  placeholder="Job Role (e.g. SOC Analyst)"
                  className="w-full px-3 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs"
                />
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
                <textarea
                  rows={3}
                  required
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Question text..."
                  className="w-full px-3 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs"
                />
                <textarea
                  rows={3}
                  required
                  value={detailedExplanation}
                  onChange={(e) => setDetailedExplanation(e.target.value)}
                  placeholder="Verified explanation..."
                  className="w-full px-3 py-2 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#8B5CF6] text-xs font-semibold"
                >
                  Add Question
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                {data.questions.map((q) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-xl bg-[#121A2B] border border-white/[0.08] flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="text-xs text-[#22D3EE]">
                        {q.domain} · {q.jobRole} · {q.difficulty}
                      </p>
                      <p className="text-sm font-medium mt-1">{q.questionText}</p>
                    </div>
                    <button
                      onClick={() => deleteQuestion(q.id)}
                      className="text-[#94A3B8] hover:text-red-400 shrink-0"
                      title="Delete question"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="rounded-xl bg-[#121A2B] border border-white/[0.08] overflow-hidden">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-[#94A3B8]">
                  <tr>
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 px-4 font-medium">{u.fullName}</td>
                      <td className="py-3 px-4 text-[#94A3B8]">{u.email}</td>
                      <td className="py-3 px-4 font-mono text-xs text-[#22D3EE]">{u.role}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => toggleRole(u.id, u.role)}
                          className="inline-flex items-center gap-1 text-xs text-[#8B5CF6] hover:underline"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          Toggle Admin
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'prompts' && (
            <div className="space-y-4 max-w-3xl">
              {data.prompts.map((p) => (
                <PromptEditorCard key={p.agentKey} prompt={p} onSave={savePrompt} />
              ))}
            </div>
          )}
        </>
      )}
    </AppLayout>
  );
}

function PromptEditorCard({
  prompt,
  onSave,
}: {
  prompt: { agentKey: string; agentName: string; systemPrompt: string };
  onSave: (key: string, text: string) => void;
}) {
  const [val, setVal] = useState(prompt.systemPrompt);
  return (
    <div className="p-5 rounded-2xl bg-[#121A2B] border border-white/[0.08] space-y-3">
      <h4 className="font-display font-semibold text-sm">{prompt.agentName}</h4>
      <textarea
        rows={3}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        className="w-full p-3 rounded-lg bg-[#080B14] border border-white/[0.1] text-xs"
      />
      <button
        onClick={() => onSave(prompt.agentKey, val)}
        className="px-4 py-1.5 rounded-lg bg-[#8B5CF6] text-xs font-medium"
      >
        Save Prompt
      </button>
    </div>
  );
}
