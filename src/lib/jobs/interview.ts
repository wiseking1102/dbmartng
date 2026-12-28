export type InterviewQuestion = { key: string; prompt: string; guidance: string };

const COMMON: InterviewQuestion[] = [
  { key: "introduction", prompt: "Tell us about yourself and the experience or strengths you would bring to DBMart.", guidance: "Focus on experience, strengths and the kind of work you enjoy." },
  { key: "motivation", prompt: "Why are you interested in this role, and why DBMart?", guidance: "Connect your interests to the role and what DBMart is building." },
  { key: "achievement", prompt: "Tell us about a project, task or responsibility you handled well. What was your contribution and what was the outcome?", guidance: "Use a real example. Explain the situation, your actions and the result." },
  { key: "scenario", prompt: "Describe how you would approach a realistic challenge in this role.", guidance: "Explain how you would understand the problem, decide what matters and communicate your progress." },
  { key: "growth", prompt: "What would you hope to learn or accomplish in your first 90 days, and what support would help you do your best work?", guidance: "Be specific about goals, learning and the environment you work best in." },
];

const SCENARIOS: Record<string, string> = {
  community: "A vendor says their products are not getting enough attention and is frustrated with DBMart. How would you understand the issue, support the vendor and follow up?",
  content: "DBMart needs a week of social content that helps buyers discover vendors without sounding repetitive. How would you plan the content and measure whether it worked?",
  developer: "A checkout or account flow works on your device but fails for some users. How would you investigate, prioritise the fix, test it and communicate progress?",
  qa: "You discover a bug that affects some users shortly before a release. How would you reproduce it, document its impact and help the team decide what to do?",
  other: "Describe a realistic challenge you expect in the role you applied for and how you would approach solving it.",
};

export function questionsForRole(role: string): InterviewQuestion[] {
  return COMMON.map((question) => question.key === "scenario"
    ? { ...question, prompt: SCENARIOS[role] || SCENARIOS.other }
    : question);
}
