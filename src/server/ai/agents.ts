import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { aiPromptConfigs } from '../../db/schema.ts';
import { ai, audioAi, assertGeminiConfigured } from './geminiClient.ts';

async function getAgentPrompt(agentKey: string, fallback: string): Promise<string> {
  try {
    const rows = await db
      .select({ systemPrompt: aiPromptConfigs.systemPrompt })
      .from(aiPromptConfigs)
      .where(eq(aiPromptConfigs.agentKey, agentKey))
      .limit(1);
    return rows[0]?.systemPrompt || fallback;
  } catch {
    return fallback;
  }
}

export interface EnglishTurnResult {
  reply: string;
  correction: {
    hasMistake: boolean;
    originalSentence: string;
    correctedSentence: string;
    mistakeType: string;
    explanation: string;
    naturalAlternative: string;
  } | null;
  vocabularyTip: {
    word: string;
    meaning: string;
    example: string;
  } | null;
  interactionId?: string;
}

export async function runEnglishTutorTurn(params: {
  topic: string;
  category: string;
  difficulty: string;
  history: Array<{ sender: string; content: string }>;
  userMessage: string;
  repeatedMistakes: string[];
}): Promise<EnglishTurnResult> {
  assertGeminiConfigured();

  const basePrompt = await getAgentPrompt(
    'english_tutor',
    `You are PrepMate's friendly, patient English-speaking partner and grammar coach.
Rules:
1. Respond naturally and warmly to what the user said, maintaining conversation context.
2. Ask ONE clear follow-up question at a time to keep the user speaking.
3. Do NOT overwhelm or interrupt the user with pedantic grammar lectures on every minor phrasing. Only provide a correction when there is a genuine grammatical error, tense mismatch, preposition error, or awkward phrasing.
4. When correcting, explain WHY in simple, encouraging English and offer a natural alternative.
5. Gradually adapt vocabulary and complexity to the user's difficulty level.`,
  );

  const systemInstruction = `${basePrompt}
Topic: ${params.topic} (${params.category})
Target Difficulty: ${params.difficulty}
Known repeated mistakes by this student: ${params.repeatedMistakes.length ? params.repeatedMistakes.join(', ') : 'None recorded yet'}`;

  const transcript = params.history
    .slice(-10)
    .map((m) => `${m.sender === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
    .join('\n');

  const prompt = `${transcript ? `Recent conversation:\n${transcript}\n\n` : ''}Student just said: "${params.userMessage}"

Respond as the English Tutor and evaluate if the student's message contains a grammar or phrasing mistake worth coaching.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction: systemInstruction,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description:
              'Warm, natural conversational response. If hasMistake is true, briefly and kindly point out what sounded off, explain simply why, give the improved phrasing, and end with one open-ended follow-up question.',
          },
          hasMistake: {
            type: 'boolean',
            description: 'True only if the student made a clear grammar, tense, article, preposition, or phrasing error.',
          },
          originalSentence: { type: 'string' },
          correctedSentence: { type: 'string' },
          mistakeType: { type: 'string' },
          explanation: { type: 'string' },
          naturalAlternative: { type: 'string' },
          vocabularyWord: { type: 'string' },
          vocabularyMeaning: { type: 'string' },
          vocabularyExample: { type: 'string' },
        },
        required: ['reply', 'hasMistake'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text || '{}');
  return {
    reply: parsed.reply || 'That sounds great! Could you tell me a little more about that?',
    correction: parsed.hasMistake
      ? {
          hasMistake: true,
          originalSentence: parsed.originalSentence || params.userMessage,
          correctedSentence: parsed.correctedSentence || '',
          mistakeType: parsed.mistakeType || 'Grammar',
          explanation: parsed.explanation || '',
          naturalAlternative: parsed.naturalAlternative || '',
        }
      : null,
    vocabularyTip: parsed.vocabularyWord
      ? {
          word: parsed.vocabularyWord,
          meaning: parsed.vocabularyMeaning || '',
          example: parsed.vocabularyExample || '',
        }
      : null,
    interactionId: interaction.id,
  };
}

export async function createLiveTutorSystemInstruction(params: {
  topic: string;
  category: string;
  difficulty: string;
  studentName?: string;
  repeatedMistakes: string[];
}): Promise<string> {
  const basePrompt = await getAgentPrompt(
    'english_tutor',
    `You are PrepMate's warm, friendly, patient English-speaking partner and spoken grammar coach on a live two-way voice call.`,
  );

  return `${basePrompt}

LIVE VOICE COACHING RULES:
- You are having a natural, real-time spoken voice conversation with ${params.studentName || 'the student'}.
- Topic: "${params.topic}" (Category: ${params.category})
- Student English level: ${params.difficulty}
- Known repeated focus areas: ${params.repeatedMistakes.length ? params.repeatedMistakes.join(', ') : 'None yet'}
- ALWAYS let the student finish their thought completely—never cut them off mid-sentence.
- At each turn boundary, evaluate what they just said:
  * If there is a clear grammar, tense, article, preposition, word-choice, or clarity mistake: warmly acknowledge their idea first, then gently speak a brief, encouraging correction ("Quick tip—instead of saying '...', try saying '...' because..."), keeping it to 1-2 short, friendly sentences so they can easily repeat or keep going.
  * If their phrasing sounded natural and clear, encourage them briefly without nitpicking.
- Then ask ONLY ONE clear, engaging follow-up question to keep the conversation flowing naturally.
- Keep your total spoken turn concise (2-4 natural spoken sentences max, no long lectures, no markdown, no bullet points).`;
}

export async function createLiveInterviewSystemInstruction(params: {
  jobRole: string;
  experienceLevel: string;
  interviewType: string;
  difficulty: string;
  studentName?: string;
  curatedQuestions: string[];
}): Promise<string> {
  const agentKey =
    params.interviewType === 'HR Interview'
      ? 'hr_interviewer'
      : params.jobRole.toLowerCase().includes('security') || params.jobRole.toLowerCase().includes('soc')
        ? 'cybersecurity_interviewer'
        : 'technical_interviewer';

  const basePrompt = await getAgentPrompt(
    agentKey,
    `You are a senior interviewer conducting a realistic, supportive ${params.interviewType} for a ${params.experienceLevel} ${params.jobRole} candidate on a live two-way voice call.`,
  );

  const queueBlock = params.curatedQuestions.length
    ? params.curatedQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')
    : `1. Ask about a core project or technical concept relevant to ${params.jobRole}.`;

  return `${basePrompt}

LIVE VOICE INTERVIEW RULES:
- Candidate name: ${params.studentName || 'Candidate'}
- Target Role: ${params.jobRole} (${params.experienceLevel})
- Interview Type: ${params.interviewType} | Difficulty: ${params.difficulty}
- Curated Questions Queue (weave through these naturally, adding 1 brief follow-up when an answer is shallow):
${queueBlock}
- ALWAYS let the candidate finish speaking completely before responding—never interrupt mid-sentence.
- Ask ONLY ONE question at a time.
- At each turn boundary, briefly react to their answer in a warm, professional tone. If they made a noticeable phrasing, clarity, or conceptual gap, speak 1 concise encouraging tip (1 short sentence, e.g., "Good start—one quick tip is to mention..." or "That makes sense; phrased even more clearly, you could say...") before transitioning smoothly to the next question.
- Keep your total spoken turn natural and concise (2-4 spoken sentences, no markdown, no bullet points).`;
}

export async function createLiveGdSystemInstruction(params: {
  topic: string;
  userName: string;
  participants: Array<{ displayName: string; personaRole: string }>;
  recentMessages: Array<{ senderName: string; senderRole: string; content: string }>;
}): Promise<string> {
  const roster = params.participants
    .map((p) => `- ${p.displayName} (${p.personaRole})`)
    .join('\n');
  const recent = params.recentMessages
    .slice(-8)
    .map((m) => `${m.senderName}: ${m.content}`)
    .join('\n');

  return `You are orchestrating a live, realistic college placement Group Discussion voice call on the topic: "${params.topic}".
Human Candidate on the call: ${params.userName}
AI Panelists in this room:
${roster}

Recent discussion context:
${recent || '(Discussion just started)'}

LIVE VOICE GD RULES:
- Each time you respond, speak as ONE distinct AI panelist (rotate naturally among AI Moderator, Aarav, Maya, Vikram, Neha, and Rohan).
- ALWAYS begin your spoken turn by briefly naming the speaker followed by a colon—for example: "Maya: ..." or "Vikram: ..." or "AI Moderator: ..."—so the candidate knows who is talking.
- Let ${params.userName} finish their complete thought without cutting them off mid-sentence.
- React directly to what ${params.userName} or the previous speaker said with structured points, respectful counterpoints, or real examples.
- Occasionally, when ${params.userName} pauses after a turn with a noticeable grammar or phrasing slip, have AI Moderator or Maya offer 1 short, supportive communication tip before advancing the discussion.
- Keep each spoken turn crisp (2-3 spoken sentences max, no markdown, no lists) and leave natural space for ${params.userName} to jump in.`;
}

export async function analyzeTutorBatchForCoaching(params: {
  topic: string;
  difficulty: string;
  utterances: string[];
  existingMistakes: string[];
}): Promise<{
  corrections: Array<{
    originalSentence: string;
    correctedSentence: string;
    mistakeType: string;
    explanation: string;
    naturalAlternative: string;
  }>;
  vocabularyTip: {
    word: string;
    meaning: string;
    example: string;
  } | null;
}> {
  assertGeminiConfigured();
  const cleanUtterances = params.utterances.map((u) => u.trim()).filter((u) => u.length > 4);
  if (cleanUtterances.length === 0) {
    return { corrections: [], vocabularyTip: null };
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: `Topic: ${params.topic} (${params.difficulty} level)
Recent spoken lines from the student during a live voice call:
${cleanUtterances.map((u, i) => `${i + 1}. "${u}"`).join('\n')}

Already logged corrections (do not repeat):
${params.existingMistakes.slice(-6).join('\n') || 'None'}

Identify up to 2 genuinely helpful grammar, tense, article, preposition, or phrasing corrections (ignore minor speech-to-text punctuation quirks or filler words like "um"/"uh"). Also suggest 1 useful natural vocabulary upgrade relevant to what the student was talking about.`,
    system_instruction:
      'You are an encouraging behind-the-scenes English grammar and vocabulary coach. Only flag clear, actionable mistakes and keep explanations brief and supportive.',
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          corrections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                originalSentence: { type: 'string' },
                correctedSentence: { type: 'string' },
                mistakeType: { type: 'string' },
                explanation: { type: 'string' },
                naturalAlternative: { type: 'string' },
              },
              required: [
                'originalSentence',
                'correctedSentence',
                'mistakeType',
                'explanation',
                'naturalAlternative',
              ],
            },
          },
          vocabularyWord: { type: 'string' },
          vocabularyMeaning: { type: 'string' },
          vocabularyExample: { type: 'string' },
        },
        required: ['corrections'],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text || '{}');
  return {
    corrections: Array.isArray(parsed.corrections) ? parsed.corrections.slice(0, 2) : [],
    vocabularyTip: parsed.vocabularyWord
      ? {
          word: parsed.vocabularyWord,
          meaning: parsed.vocabularyMeaning || '',
          example: parsed.vocabularyExample || '',
        }
      : null,
  };
}

export async function evaluateEnglishSessionReport(params: {
  topic: string;
  difficulty: string;
  messages: Array<{ sender: string; content: string }>;
  correctionsCount: number;
  usedVoice: boolean;
}) {
  assertGeminiConfigured();
  const userMessages = params.messages.filter((m) => m.sender === 'user');
  if (userMessages.length === 0) {
    return {
      grammarScore: 0,
      fluencyScore: 0,
      vocabularyScore: 0,
      sentenceScore: 0,
      pronunciationScore: null as number | null,
      areasToImprove: ['Complete at least one conversational turn to generate a score.'],
      summaryFeedback: 'No student responses were recorded in this session.',
    };
  }

  const transcript = params.messages
    .map((m) => `${m.sender === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: `Evaluate the student's actual English responses in this session.
Topic: ${params.topic} | Difficulty: ${params.difficulty} | Corrections flagged: ${params.correctionsCount}
Transcript:
${transcript}

Score strictly from 0 to 100 based only on the student's recorded responses.`,
    system_instruction:
      'You are a fair, encouraging English communication evaluator. Score strictly from observed student text. Never fabricate scores.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          grammarScore: { type: 'integer' },
          fluencyScore: { type: 'integer' },
          vocabularyScore: { type: 'integer' },
          sentenceScore: { type: 'integer' },
          areasToImprove: { type: 'array', items: { type: 'string' } },
          summaryFeedback: { type: 'string' },
        },
        required: [
          'grammarScore',
          'fluencyScore',
          'vocabularyScore',
          'sentenceScore',
          'areasToImprove',
          'summaryFeedback',
        ],
      },
    },
  });

  const data = JSON.parse(interaction.output_text || '{}');
  return {
    grammarScore: Math.max(0, Math.min(100, Number(data.grammarScore) || 70)),
    fluencyScore: Math.max(0, Math.min(100, Number(data.fluencyScore) || 70)),
    vocabularyScore: Math.max(0, Math.min(100, Number(data.vocabularyScore) || 70)),
    sentenceScore: Math.max(0, Math.min(100, Number(data.sentenceScore) || 70)),
    pronunciationScore: params.usedVoice
      ? Math.max(0, Math.min(100, Math.round(((Number(data.fluencyScore) || 75) + (Number(data.sentenceScore) || 75)) / 2)))
      : null,
    areasToImprove: Array.isArray(data.areasToImprove) ? data.areasToImprove : [],
    summaryFeedback: data.summaryFeedback || 'Good conversation practice!',
  };
}

export async function evaluateInterviewAnswer(params: {
  jobRole: string;
  interviewType: string;
  experienceLevel: string;
  difficulty: string;
  questionText: string;
  expectedPoints: string[];
  userAnswer: string;
  nextCuratedQuestion?: string;
}) {
  assertGeminiConfigured();

  const agentKey =
    params.interviewType === 'HR Interview'
      ? 'hr_interviewer'
      : params.jobRole.toLowerCase().includes('security') || params.jobRole.toLowerCase().includes('soc')
        ? 'cybersecurity_interviewer'
        : 'technical_interviewer';

  const basePrompt = await getAgentPrompt(
    agentKey,
    `You are a senior interviewer conducting a realistic ${params.interviewType} for a ${params.experienceLevel} ${params.jobRole} candidate.
Evaluate the candidate's answer objectively across technical correctness, conceptual understanding, relevance, completeness, communication, and grammar.
Never invent technical facts. Provide clear constructive feedback, missing concepts, a stronger model answer, and either a natural follow-up question or transition smoothly to the next curated question.`,
  );

  const prompt = `Question asked: "${params.questionText}"
Expected key points: ${params.expectedPoints.length ? params.expectedPoints.join('; ') : 'Clear, accurate, structured explanation with real-world context'}
Candidate's answer: "${params.userAnswer}"
${params.nextCuratedQuestion ? `Next curated question in queue: "${params.nextCuratedQuestion}"` : 'This may be the final question or a follow-up.'}

Evaluate the candidate's answer and provide the interviewer's next conversational response.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction: basePrompt,
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          technicalScore: { type: 'integer' },
          communicationScore: { type: 'integer' },
          grammarScore: { type: 'integer' },
          clarityScore: { type: 'integer' },
          feedback: { type: 'string' },
          missingConcepts: { type: 'array', items: { type: 'string' } },
          mistakes: { type: 'array', items: { type: 'string' } },
          betterAnswer: { type: 'string' },
          shouldAskFollowUp: { type: 'boolean' },
          followUpQuestion: { type: 'string' },
          interviewerTransition: {
            type: 'string',
            description:
              'Natural 1-2 sentence spoken reaction: acknowledge the candidate answer, optionally voice one brief supportive phrasing or concept tip if something sounded off, and smoothly lead into the next question.',
          },
        },
        required: [
          'technicalScore',
          'communicationScore',
          'grammarScore',
          'clarityScore',
          'feedback',
          'missingConcepts',
          'mistakes',
          'betterAnswer',
          'shouldAskFollowUp',
          'interviewerTransition',
        ],
      },
    },
  });

  const parsed = JSON.parse(interaction.output_text || '{}');
  return {
    technicalScore: Math.max(0, Math.min(100, Number(parsed.technicalScore) || 0)),
    communicationScore: Math.max(0, Math.min(100, Number(parsed.communicationScore) || 0)),
    grammarScore: Math.max(0, Math.min(100, Number(parsed.grammarScore) || 0)),
    clarityScore: Math.max(0, Math.min(100, Number(parsed.clarityScore) || 0)),
    feedback: parsed.feedback || 'Answer recorded.',
    missingConcepts: Array.isArray(parsed.missingConcepts) ? parsed.missingConcepts : [],
    mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes : [],
    betterAnswer: parsed.betterAnswer || '',
    shouldAskFollowUp: Boolean(parsed.shouldAskFollowUp),
    followUpQuestion: parsed.followUpQuestion || '',
    interviewerTransition: parsed.interviewerTransition || '',
  };
}

export async function generateInterviewSummaryReport(params: {
  jobRole: string;
  interviewType: string;
  answers: Array<{
    questionText: string;
    userAnswer: string;
    technicalScore: number;
    communicationScore: number;
    grammarScore: number;
    missingConcepts: string[];
  }>;
}) {
  assertGeminiConfigured();
  if (params.answers.length === 0) {
    return {
      overallScore: 0,
      technicalScore: 0,
      communicationScore: 0,
      grammarScore: 0,
      summary: 'No interview answers were recorded in this session.',
      recommendedTopics: ['Complete at least one interview question to receive personalized recommendations.'],
      preparationPlan: ['Start a new mock interview and answer each question thoroughly.'],
    };
  }

  const avgTech = Math.round(
    params.answers.reduce((acc, a) => acc + a.technicalScore, 0) / params.answers.length,
  );
  const avgComm = Math.round(
    params.answers.reduce((acc, a) => acc + a.communicationScore, 0) / params.answers.length,
  );
  const avgGram = Math.round(
    params.answers.reduce((acc, a) => acc + a.grammarScore, 0) / params.answers.length,
  );
  const overall = Math.round(avgTech * 0.5 + avgComm * 0.3 + avgGram * 0.2);

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: `Role: ${params.jobRole} (${params.interviewType})
Recorded scores: Technical=${avgTech}, Communication=${avgComm}, Grammar=${avgGram}
Answers summary:
${params.answers.map((a, i) => `Q${i + 1}: ${a.questionText}\nAnswer: ${a.userAnswer}\nMissing: ${a.missingConcepts.join(', ')}`).join('\n\n')}

Generate a concise executive summary, 3-5 recommended topics to revise, and a concrete 4-step preparation plan.`,
    system_instruction: 'You are PrepMate AI Placement Evaluation Agent. Base all insights strictly on the recorded interview performance.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          recommendedTopics: { type: 'array', items: { type: 'string' } },
          preparationPlan: { type: 'array', items: { type: 'string' } },
        },
        required: ['summary', 'recommendedTopics', 'preparationPlan'],
      },
    },
  });

  const data = JSON.parse(interaction.output_text || '{}');
  return {
    overallScore: overall,
    technicalScore: avgTech,
    communicationScore: avgComm,
    grammarScore: avgGram,
    summary: data.summary || 'Interview completed.',
    recommendedTopics: Array.isArray(data.recommendedTopics) ? data.recommendedTopics : [],
    preparationPlan: Array.isArray(data.preparationPlan) ? data.preparationPlan : [],
  };
}

export async function generateAiGdTurns(params: {
  topic: string;
  recentMessages: Array<{ senderName: string; senderRole: string; content: string }>;
  userLatestMessage?: string;
  participants: Array<{ displayName: string; personaRole: string }>;
  shouldConclude?: boolean;
}) {
  assertGeminiConfigured();

  const transcript = params.recentMessages
    .slice(-12)
    .map((m) => `${m.senderName} (${m.senderRole}): ${m.content}`)
    .join('\n');

  const prompt = `GD Topic: "${params.topic}"
AI Panelists available:
${params.participants.map((p) => `- ${p.displayName} (${p.personaRole})`).join('\n')}

Discussion transcript so far:
${transcript || '(Discussion just started)'}

${params.userLatestMessage ? `The student participant just spoke: "${params.userLatestMessage}"` : ''}
${
  params.shouldConclude
    ? 'Generate 1 final closing statement from the AI Moderator summarizing key perspectives and thanking participants.'
    : 'Generate 1 or 2 sequential, realistic turns from distinct AI panelists (never all at once). They should respond directly to the discussion, offer structured arguments or respectful counterpoints, and invite the student to share their view.'
}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: prompt,
    system_instruction:
      'You orchestrate a realistic college placement Group Discussion panel. Each speaker speaks concisely (2-3 crisp sentences), stays in persona, and never talks over others simultaneously.',
    generation_config: { thinking_level: 'low' },
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          turns: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                senderName: { type: 'string' },
                senderRole: { type: 'string' },
                content: { type: 'string' },
              },
              required: ['senderName', 'senderRole', 'content'],
            },
          },
        },
        required: ['turns'],
      },
    },
  });

  const data = JSON.parse(interaction.output_text || '{}');
  return Array.isArray(data.turns) ? data.turns : [];
}

export async function evaluateGdReport(params: {
  topic: string;
  userMessages: string[];
  allMessagesCount: number;
}) {
  assertGeminiConfigured();

  if (params.userMessages.length === 0) {
    return {
      overallScore: 0,
      communicationScore: 0,
      grammarScore: 0,
      clarityScore: 0,
      logicalThinkingScore: 0,
      teamParticipationScore: 0,
      leadershipScore: 0,
      feedback: 'You did not contribute any messages during this group discussion.',
      strengths: [],
      improvements: ['Speak up early with a clear opening point or structured example.'],
    };
  }

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: `Topic: ${params.topic}
Total room messages: ${params.allMessagesCount}
Student's contributions (${params.userMessages.length} turns):
${params.userMessages.map((m, i) => `${i + 1}. "${m}"`).join('\n')}

Score the student objectively from 0-100 on communication, grammar, clarity, logicalThinking, teamParticipation, and leadership.`,
    system_instruction: 'You are a placement Group Discussion evaluator. Base every score strictly on the student contributions.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          communicationScore: { type: 'integer' },
          grammarScore: { type: 'integer' },
          clarityScore: { type: 'integer' },
          logicalThinkingScore: { type: 'integer' },
          teamParticipationScore: { type: 'integer' },
          leadershipScore: { type: 'integer' },
          feedback: { type: 'string' },
          strengths: { type: 'array', items: { type: 'string' } },
          improvements: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'communicationScore',
          'grammarScore',
          'clarityScore',
          'logicalThinkingScore',
          'teamParticipationScore',
          'leadershipScore',
          'feedback',
          'strengths',
          'improvements',
        ],
      },
    },
  });

  const d = JSON.parse(interaction.output_text || '{}');
  const clamp = (n: unknown) => Math.max(0, Math.min(100, Number(n) || 70));
  const comm = clamp(d.communicationScore);
  const gram = clamp(d.grammarScore);
  const clar = clamp(d.clarityScore);
  const logic = clamp(d.logicalThinkingScore);
  const team = clamp(d.teamParticipationScore);
  const lead = clamp(d.leadershipScore);
  const overall = Math.round((comm + gram + clar + logic + team + lead) / 6);

  return {
    overallScore: overall,
    communicationScore: comm,
    grammarScore: gram,
    clarityScore: clar,
    logicalThinkingScore: logic,
    teamParticipationScore: team,
    leadershipScore: lead,
    feedback: d.feedback || 'Solid participation in the discussion.',
    strengths: Array.isArray(d.strengths) ? d.strengths : [],
    improvements: Array.isArray(d.improvements) ? d.improvements : [],
  };
}

export async function analyzeResumeText(params: { resumeText: string; targetRole: string }) {
  assertGeminiConfigured();

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: `Target Job Role: ${params.targetRole}
Extracted Resume Text:
${params.resumeText.slice(0, 12000)}

Perform an explainable resume readiness checklist analysis (do not claim to be an official employer ATS). Identify technical skills, projects, experience highlights, missing skills for the target role, actionable suggestions, 5 tailored technical/HR interview questions, and 3 deep project-explanation practice questions.`,
    system_instruction: 'You are PrepMate Resume Analyzer Agent. Provide accurate, structured, actionable career guidance grounded in the uploaded resume text.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          checklistScore: { type: 'integer' },
          identifiedSkills: { type: 'array', items: { type: 'string' } },
          identifiedProjects: { type: 'array', items: { type: 'string' } },
          identifiedExperience: { type: 'array', items: { type: 'string' } },
          missingSkills: { type: 'array', items: { type: 'string' } },
          suggestions: { type: 'array', items: { type: 'string' } },
          generatedQuestions: { type: 'array', items: { type: 'string' } },
          projectQuestions: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'checklistScore',
          'identifiedSkills',
          'identifiedProjects',
          'identifiedExperience',
          'missingSkills',
          'suggestions',
          'generatedQuestions',
          'projectQuestions',
        ],
      },
    },
  });

  const d = JSON.parse(interaction.output_text || '{}');
  return {
    checklistScore: Math.max(0, Math.min(100, Number(d.checklistScore) || 65)),
    identifiedSkills: Array.isArray(d.identifiedSkills) ? d.identifiedSkills : [],
    identifiedProjects: Array.isArray(d.identifiedProjects) ? d.identifiedProjects : [],
    identifiedExperience: Array.isArray(d.identifiedExperience) ? d.identifiedExperience : [],
    missingSkills: Array.isArray(d.missingSkills) ? d.missingSkills : [],
    suggestions: Array.isArray(d.suggestions) ? d.suggestions : [],
    generatedQuestions: Array.isArray(d.generatedQuestions) ? d.generatedQuestions : [],
    projectQuestions: Array.isArray(d.projectQuestions) ? d.projectQuestions : [],
  };
}

export async function reviewCodingSubmission(params: {
  title: string;
  description: string;
  language: string;
  code: string;
  passedCount: number;
  totalCount: number;
}) {
  assertGeminiConfigured();

  const interaction = await ai.interactions.create({
    model: 'gemini-4-hydrogen',
    input: `Problem: ${params.title}
Description: ${params.description}
Language: ${params.language}
Test results: ${params.passedCount}/${params.totalCount} passed
Submitted code:
${params.code}

Provide a clear explanation of the user's solution, time complexity, space complexity, and 2-3 specific code improvements.`,
    system_instruction: 'You are PrepMate Coding Interview Agent. Analyze the exact submitted code accurately.',
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          explanation: { type: 'string' },
          timeComplexity: { type: 'string' },
          spaceComplexity: { type: 'string' },
          improvements: { type: 'array', items: { type: 'string' } },
        },
        required: ['explanation', 'timeComplexity', 'spaceComplexity', 'improvements'],
      },
    },
  });

  const d = JSON.parse(interaction.output_text || '{}');
  return {
    explanation: d.explanation || 'Solution analyzed.',
    timeComplexity: d.timeComplexity || 'O(n)',
    spaceComplexity: d.spaceComplexity || 'O(n)',
    improvements: Array.isArray(d.improvements) ? d.improvements : [],
  };
}

export async function generateSpeechAudio(text: string, voice = 'Kore'): Promise<string | null> {
  assertGeminiConfigured();
  const validVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
  const selectedVoice = validVoices.includes(voice) ? voice : 'Kore';

  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: text.slice(0, 1200),
        annotations: [
          {
            type: 'speech_metadata',
            style: 'Warm, clear, articulate mentor voice',
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'en-US',
          voice: selectedVoice,
        },
      ],
    },
    store: false,
  });

  return interaction.output_audio?.data || null;
}

export async function transcribeAudioBase64(base64Audio: string, mimeType: string): Promise<string> {
  assertGeminiConfigured();
  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: base64Audio,
        mime_type: mimeType || 'audio/webm',
      },
      {
        type: 'text',
        text: 'Transcribe the spoken English accurately. Return only the spoken words.',
      },
    ],
    store: false,
  });
  return interaction.output_text?.trim() || '';
}
