import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ChevronDown,
  Code2,
  FileSearch,
  MessageSquare,
  Mic,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

const FAQS = [
  {
    q: 'How does the AI English Speaking Partner correct my grammar?',
    a: 'You can speak using your microphone or type naturally. The AI responds with one follow-up question at a time without interrupting every sentence, and logs clear grammar corrections, simple explanations, and natural alternatives in a dedicated coaching panel.',
  },
  {
    q: 'Are mock interview questions curated or randomly invented?',
    a: 'PrepMate AI combines a curated, verified technical question bank across Python, Linux, Networking, Cybersecurity, Cloud, DSA, and HR with an adaptive AI interviewer that evaluates conceptual understanding and asks realistic follow-ups.',
  },
  {
    q: 'Can I practice Group Discussions with both AI panelists and real friends?',
    a: 'Yes. You can start an AI Panel GD with six distinct personas (Logical Thinker, Critical Thinker, Technical Expert, Opposing Viewpoint, Supportive Speaker, and Moderator) or create a Friends GD Room with a shareable invite code, real-time WebSocket transcript, and WebRTC voice audio.',
  },
  {
    q: 'How are my dashboard readiness scores calculated?',
    a: 'Every score on your dashboard is computed strictly from your recorded English Tutor sessions, Mock Interviews, Group Discussions, and Technical Practice attempts—never fabricated.',
  },
];

export function LandingPage() {
  const { firebaseUser } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const targetCta = firebaseUser ? '/dashboard' : '/register';

  return (
    <div className="min-h-screen bg-[#080B14] text-[#F8FAFC]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#080B14]/85 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
          >
            PrepMate AI
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#94A3B8]">
            <a
              href="#features"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#english-tutor"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              English Tutor
            </a>
            <a
              href="#mock-interview"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Interviews
            </a>
            <a
              href="#group-discussion"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              Group Discussion
            </a>
            <a
              href="#faq"
              className="hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
            >
              FAQ
            </a>
          </nav>

          <div className="shrink-0">
            <Link
              to={targetCta}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              {firebaseUser ? 'Open Dashboard' : 'Start Practicing'}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p className="text-xs font-medium tracking-wide text-[#22D3EE] mb-4">
              AI English Coaching · Technical Interviews · Placement Readiness
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.1] text-[#F8FAFC] max-w-2xl">
              Speak Confidently. Think Clearly. Get Placement Ready.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#94A3B8] leading-relaxed max-w-xl">
              One AI-powered platform to master English communication, practice real-world
              interviews, and improve your placement skills.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to={targetCta}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Start Practicing
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#121A2B] border border-white/[0.1] hover:border-white/20 text-[#F8FAFC] text-sm font-medium transition-colors whitespace-nowrap"
              >
                Explore Features
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-6"
          >
            <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-white/[0.08] bg-[#121A2B]">
              <img
                src="/src/assets/images/hero_prepmate_studio_1797418886313.jpg"
                alt="Student practicing English communication and technical interview preparation at a modern workspace"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080B14] via-[#080B14]/30 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.1] pt-4">
                <div>
                  <p className="text-xs text-[#94A3B8]">Unified Preparation Environment</p>
                  <p className="text-sm font-semibold text-[#F8FAFC] mt-0.5">
                    Voice Tutor · Adaptive Interviews · Live Group Discussions
                  </p>
                </div>
                <span className="text-xs font-mono text-[#22D3EE] tabular-nums">
                  16 Technical Domains
                </span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full-Width Key Capabilities Strip */}
        <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 border-t border-white/[0.08] pt-8">
          <div className="p-4 rounded-xl bg-[#121A2B] border border-white/[0.08]">
            <p className="font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">12</p>
            <p className="text-xs text-[#94A3B8] mt-1">
              Real-world English conversation categories with grammar coaching
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#121A2B] border border-white/[0.08]">
            <p className="font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">16</p>
            <p className="text-xs text-[#94A3B8] mt-1">
              IT job roles across Python, Linux, Cloud, Cyber &amp; Full Stack
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#121A2B] border border-white/[0.08]">
            <p className="font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">6</p>
            <p className="text-xs text-[#94A3B8] mt-1">
              AI Group Discussion personas plus live WebRTC friend rooms
            </p>
          </div>
          <div className="p-4 rounded-xl bg-[#121A2B] border border-white/[0.08]">
            <p className="font-mono text-2xl font-bold text-[#F8FAFC] tabular-nums">100%</p>
            <p className="text-xs text-[#94A3B8] mt-1">
              Evaluation scores derived strictly from recorded user practice
            </p>
          </div>
        </div>
      </section>

      {/* Platform Features Bento Grid */}
      <section id="features" className="max-w-[1440px] mx-auto px-4 sm:px-8 py-16 border-t border-white/[0.06]">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-medium text-[#22D3EE]">Platform Capabilities</p>
          <h2 className="font-display text-3xl font-bold tracking-tight mt-2">
            Built for every stage of campus and technical placement
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="md:col-span-2 p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 text-[#22D3EE] mb-4">
                <Mic className="w-5 h-5" />
                <span className="text-xs font-medium text-[#94A3B8]">
                  Voice &amp; Text · Live Corrections
                </span>
              </div>
              <h3 className="font-display text-xl font-semibold">AI English Speaking Partner</h3>
              <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed max-w-xl">
                Speak naturally with an encouraging AI partner across Daily Life, Office
                Communication, HR, and Public Speaking. Receive sentence-level grammar explanations,
                natural alternatives, and vocabulary tips in a separate coaching panel.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-white/[0.06] flex items-center justify-between text-xs text-[#94A3B8]">
              <span>Includes Voice Playback &amp; Session Scoring</span>
              <Link to={targetCta} className="text-[#8B5CF6] hover:text-[#A78BFA] font-medium">
                Try English Tutor
              </Link>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
            <Code2 className="w-5 h-5 text-[#8B5CF6] mb-4" />
            <h3 className="font-display text-xl font-semibold">Isolated Coding Studio</h3>
            <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
              Write JavaScript or Python solutions, run test cases inside an isolated execution
              sandbox, and receive AI complexity and clean-code reviews.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
            <FileSearch className="w-5 h-5 text-[#22D3EE] mb-4" />
            <h3 className="font-display text-xl font-semibold">AI Resume Analyzer</h3>
            <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
              Upload your PDF resume for an explainable readiness checklist, missing-skill analysis,
              and tailored technical and project-defense questions.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
            <BookOpen className="w-5 h-5 text-[#22C55E] mb-4" />
            <h3 className="font-display text-xl font-semibold">16-Subject Practice Center</h3>
            <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
              Study Python, Linux, Networking, Cybersecurity, SQL, DBMS, OS, DSA, Cloud, and DevOps
              with topic notes, MCQs, and scenario walkthroughs.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
            <BarChart3 className="w-5 h-5 text-[#F59E0B] mb-4" />
            <h3 className="font-display text-xl font-semibold">Daily Challenges &amp; Analytics</h3>
            <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
              Build a daily streak with speaking prompts, technical MCQs, coding tasks, and
              interactive charts tracking your real improvement over time.
            </p>
          </div>
        </div>
      </section>

      {/* English Tutor Showcase */}
      <section
        id="english-tutor"
        className="max-w-[1440px] mx-auto px-4 sm:px-8 py-16 border-t border-white/[0.06]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-medium text-[#22D3EE]">01. English Communication</p>
            <h2 className="font-display text-3xl font-bold tracking-tight mt-2">
              Gentle corrections without breaking your speaking flow
            </h2>
            <p className="text-sm sm:text-base text-[#94A3B8] mt-4 leading-relaxed">
              Most learners hesitate to speak because they fear making tense or preposition
              mistakes. PrepMate AI keeps the conversation natural—asking one question at a time
              while logging structured explanations on the side.
            </p>
            <div className="mt-6 space-y-3 text-sm text-[#CBD5E1]">
              <p>· Real-time voice input plus text chat fallback</p>
              <p>· Replayable AI voice responses and vocabulary tips</p>
              <p>· End-of-session Grammar, Fluency, Vocabulary &amp; Sentence scores</p>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-2xl bg-[#121A2B] border border-white/[0.08] p-6 space-y-4">
            <div className="border-b border-white/[0.06] pb-3">
              <p className="text-xs text-[#94A3B8]">Student</p>
              <p className="text-sm text-[#F8FAFC] mt-1">
                &ldquo;Yesterday I am going to college and present my final project.&rdquo;
              </p>
            </div>
            <div className="border-b border-white/[0.06] pb-3">
              <p className="text-xs text-[#22D3EE]">AI English Partner</p>
              <p className="text-sm text-[#F8FAFC] mt-1 leading-relaxed">
                &ldquo;You can say: Yesterday, I went to college and presented my final project.
                Because you are talking about yesterday, we use the past tense. Tell me, what was
                your project about?&rdquo;
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[#94A3B8]">Mistake Type</p>
                <p className="text-[#F59E0B] font-medium mt-0.5">Past Tense Verb Form</p>
              </div>
              <div>
                <p className="text-[#94A3B8]">Natural Alternative</p>
                <p className="text-[#22C55E] font-medium mt-0.5">
                  &ldquo;I went to campus yesterday to showcase my capstone.&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mock Interview Showcase */}
      <section
        id="mock-interview"
        className="max-w-[1440px] mx-auto px-4 sm:px-8 py-16 border-t border-white/[0.06]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-white/[0.08] bg-[#121A2B] min-h-[280px]">
            <img
              src="/src/assets/images/interview_preparation_scene_1797418885474.jpg"
              alt="Candidate answering a technical mock interview on laptop"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#22D3EE]">02. AI Mock Interview Engine</p>
            <h2 className="font-display text-3xl font-bold tracking-tight mt-2">
              Role-specific technical, coding, and HR interviews
            </h2>
            <p className="text-sm sm:text-base text-[#94A3B8] mt-4 leading-relaxed">
              Select from 16 IT roles—including Full Stack Developer, Cybersecurity Analyst, SOC
              Analyst, Cloud Engineer, and AI/ML Engineer—choose your experience level, and face an
              adaptive interviewer backed by a curated question bank.
            </p>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#121A2B] border border-white/[0.08]">
                <MessageSquare className="w-4 h-4 text-[#8B5CF6] mb-2" />
                <p className="text-sm font-semibold">Adaptive Follow-Ups</p>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Detects missing concepts and asks targeted follow-up questions instead of static
                  scripts.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#121A2B] border border-white/[0.08]">
                <BarChart3 className="w-4 h-4 text-[#22D3EE] mb-2" />
                <p className="text-sm font-semibold">Actionable Reports</p>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Question-by-question feedback, better answer models, and a concrete study plan.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Group Discussion Showcase */}
      <section
        id="group-discussion"
        className="max-w-[1440px] mx-auto px-4 sm:px-8 py-16 border-t border-white/[0.06]"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#22D3EE]">03. Group Discussion Rooms</p>
            <h2 className="font-display text-3xl font-bold tracking-tight mt-2">
              Practice with AI panelists or invite friends live
            </h2>
            <p className="text-sm sm:text-base text-[#94A3B8] mt-4 leading-relaxed">
              Campus placements frequently filter candidates during Group Discussions. Rehearse
              structured turn-taking against six distinct AI speakers moderated in real time, or
              share an invite link with friends for live WebRTC voice discussions.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-xs text-[#CBD5E1]">
              <span>Logical Thinker</span>
              <span>·</span>
              <span>Critical Thinker</span>
              <span>·</span>
              <span>Technical Expert</span>
              <span>·</span>
              <span>Opposing Viewpoint</span>
              <span>·</span>
              <span>AI Moderator</span>
            </div>
          </div>
          <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-white/[0.08] bg-[#121A2B] min-h-[280px]">
            <img
              src="/src/assets/images/group_discussion_room_1797418886647.jpg"
              alt="Students collaborating in a structured group discussion"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-8 py-16 border-t border-white/[0.06]">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-medium text-[#22D3EE]">How It Works</p>
          <h2 className="font-display text-3xl font-bold tracking-tight mt-2">
            Three steps from daily practice to offer-ready confidence
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
            <p className="font-mono text-xs text-[#22D3EE]">Step 01</p>
            <h3 className="font-display text-lg font-semibold mt-2">Set your target role</h3>
            <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
              Sign in and configure your degree, target role, skills, and current English comfort
              level.
            </p>
          </div>
          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
            <p className="font-mono text-xs text-[#22D3EE]">Step 02</p>
            <h3 className="font-display text-lg font-semibold mt-2">
              Practice voice, code &amp; interviews
            </h3>
            <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
              Speak with the English partner, complete Daily Challenges, run coding solutions, and
              join timed Mock Interviews or GDs.
            </p>
          </div>
          <div className="p-6 rounded-2xl bg-[#121A2B] border border-white/[0.08]">
            <p className="font-mono text-xs text-[#22D3EE]">Step 03</p>
            <h3 className="font-display text-lg font-semibold mt-2">
              Close gaps with real analytics
            </h3>
            <p className="text-sm text-[#94A3B8] mt-2 leading-relaxed">
              Review grammar patterns, technical weaknesses, and personalized next-step practice
              recommendations.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-8 py-16 border-t border-white/[0.06]">
        <h2 className="font-display text-3xl font-bold tracking-tight text-center mb-8">
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="rounded-xl bg-[#121A2B] border border-white/[0.08] overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-semibold text-[#F8FAFC] hover:bg-white/[0.02]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#94A3B8] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-[#94A3B8] leading-relaxed border-t border-white/[0.06] pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-12 text-center">
          <Link
            to={targetCta}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors"
          >
            Start Practicing Free
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.08] py-8 px-4 sm:px-8">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#94A3B8]">
          <span className="font-display font-semibold text-[#F8FAFC]">PrepMate AI</span>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-white">
              Sign in
            </Link>
            <Link to="/register" className="hover:text-white">
              Create Account
            </Link>
            <a href="#features" className="hover:text-white">
              Features
            </a>
          </div>
          <span>© 2026 PrepMate AI. All rights reserved.</span>
        </div>
      </footer>
    </div>
  );
}
