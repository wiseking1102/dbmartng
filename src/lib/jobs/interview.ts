export type InterviewQuestion = { key: string; prompt: string; guidance: string };

const COMMON: InterviewQuestion[] = [
  { key: "introduction", prompt: "Tell us about yourself and the strengths, experience or perspective you would bring to DBMart.", guidance: "Give us a clear picture of your background and what you would contribute." },
  { key: "motivation", prompt: "Why are you interested in this role, and what makes you want to work with DBMart?", guidance: "Connect your interests and values to the role and the marketplace DBMart is building." },
  { key: "achievement", prompt: "Tell us about a project, task or responsibility you handled well. What was your contribution, what challenge did you face, and what was the outcome?", guidance: "Use a real example. Be clear about what you personally did and what changed as a result." },
  { key: "problem_solving", prompt: "Describe a time you had to solve a difficult or unfamiliar problem. How did you work through it?", guidance: "Explain how you understood the problem, considered options and decided what to do." },
];

const ROLE_QUESTIONS: Record<string, InterviewQuestion[]> = {
  community: [
    { key: "role_vendor_support", prompt: "A vendor says their products are not getting enough attention and is frustrated with DBMart. How would you understand the issue, support the vendor and follow up?", guidance: "Show empathy, ask useful questions, set realistic expectations and explain how you would track the issue." },
    { key: "role_conflict", prompt: "A buyer complains that a vendor has not responded to an enquiry. How would you handle the buyer, contact the vendor and keep both sides informed?", guidance: "Explain how you would communicate fairly, protect trust and follow the issue through to resolution." },
    { key: "role_priorities", prompt: "You have several vendor requests waiting, including one urgent complaint. How would you organise your work and decide what to handle first?", guidance: "Describe your prioritisation method, communication and follow-up process." },
    { key: "role_success", prompt: "What practical steps would you take in your first month to help vendors get more value from DBMart?", guidance: "Suggest realistic actions and explain how you would know whether they are working." },
  ],
  content: [
    { key: "role_content_plan", prompt: "DBMart needs a week of social content that helps buyers discover vendors without sounding repetitive. How would you plan the content?", guidance: "Outline content themes, formats, audience, publishing rhythm and a sample idea." },
    { key: "role_brand_voice", prompt: "How would you make a vendor's product or service interesting to buyers while keeping the content accurate and trustworthy?", guidance: "Explain your creative approach, fact-checking and how you would avoid exaggerated claims." },
    { key: "role_performance", prompt: "A post receives many views but very few clicks or enquiries. What would you investigate and what would you change next?", guidance: "Talk about useful metrics, possible causes, testing and how you would learn from the result." },
    { key: "role_deadline", prompt: "You are given several content requests with the same deadline and limited information. How would you organise the work and deliver it on time?", guidance: "Explain how you clarify briefs, prioritise, collaborate and maintain quality." },
  ],
  developer: [
    { key: "role_debugging", prompt: "A checkout or account flow works on your device but fails for some users. How would you investigate, prioritise the fix, test it and communicate progress?", guidance: "Cover reproduction, logs, browser/device differences, likely causes, regression tests and communication." },
    { key: "role_security", prompt: "You discover that an API route may expose information to users who should not have access. What would you do first, and how would you fix and verify it?", guidance: "Show how you assess impact, contain exposure, enforce server-side authorisation and test access boundaries." },
    { key: "role_code_review", prompt: "A teammate submits code that works but is difficult to maintain. How would you review it and give feedback without slowing the team unnecessarily?", guidance: "Discuss correctness, readability, testing, respectful feedback and practical trade-offs." },
    { key: "role_delivery", prompt: "You are asked to build a feature but the requirements are incomplete. How would you clarify the work, break it down and deliver a reliable first version?", guidance: "Explain the questions you would ask, how you would manage assumptions and how you would validate the result." },
  ],
  qa: [
    { key: "role_release_bug", prompt: "You discover a bug that affects some users shortly before a release. How would you reproduce it, document its impact and help the team decide what to do?", guidance: "Explain severity, reproducibility, affected users, evidence and release-risk communication." },
    { key: "role_test_plan", prompt: "How would you create a practical test plan for a new account registration and login flow?", guidance: "Include positive and negative cases, edge cases, devices/browsers, security and expected results." },
    { key: "role_flaky", prompt: "A test fails intermittently but passes when you rerun it. How would you investigate whether it is a product defect or an unreliable test?", guidance: "Describe evidence gathering, repeatability, environment checks and how you would avoid hiding a real defect." },
    { key: "role_communication", prompt: "A developer disagrees with your bug severity assessment. How would you explain your findings and reach a decision?", guidance: "Focus on evidence, user impact, risk and constructive collaboration." },
  ],
  other: [
    { key: "role_challenge", prompt: "Describe a realistic challenge you expect in the role you applied for and how you would approach solving it.", guidance: "Use a practical example and explain your reasoning, actions and communication." },
    { key: "role_collaboration", prompt: "Tell us about a time you worked with someone whose approach was different from yours. How did you make the work successful?", guidance: "Explain how you listened, handled differences and kept the shared goal in view." },
    { key: "role_quality", prompt: "How do you make sure your work is accurate and dependable, especially when you are working under pressure?", guidance: "Describe the checks, tools or habits you use and how you respond when something goes wrong." },
    { key: "role_initiative", prompt: "If you noticed an opportunity to improve how your team works, how would you raise it and help put the improvement into practice?", guidance: "Show initiative while considering evidence, people affected and practical constraints." },
  ],
};

const CLOSING: InterviewQuestion[] = [
  { key: "teamwork", prompt: "What kind of team environment helps you do your best work, and how do you prefer to receive feedback?", guidance: "Be honest about how you collaborate, communicate and grow." },
  { key: "first_90_days", prompt: "What would you hope to learn or accomplish in your first 90 days at DBMart?", guidance: "Share realistic priorities and the impact you would like to make." },
];

function roleGroup(role: string): string {
  const value = String(role || "").toLowerCase();
  if (/community|vendor|customer|success/.test(value)) return "community";
  if (/content|social|media|marketing|creative/.test(value)) return "content";
  if (/developer|engineer|software|full.?stack|frontend|backend|technical/.test(value)) return "developer";
  if (/quality|assurance|qa|tester/.test(value)) return "qa";
  return "other";
}

export function questionsForRole(role: string): InterviewQuestion[] {
  return [...COMMON, ...(ROLE_QUESTIONS[roleGroup(role)] || ROLE_QUESTIONS.other), ...CLOSING];
}
