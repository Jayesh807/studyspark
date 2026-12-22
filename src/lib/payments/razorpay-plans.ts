export const AI_TOOLS = {
  exam_10q: { name: "10-question exams", limit: 4, used: "tenQuestionTrialsUsed", unlocked: "hasUnlockedTenQuestions", description: "Generate timed practice tests from your study PDFs." },
  resume: { name: "AI Resume Builder", limit: 2, used: "resumeGenerationsUsed", unlocked: "hasUnlockedResume", description: "Generate editable resumes and export them as PDFs." },
  doubts: { name: "Ask Doubts", limit: 10, used: "doubtsUsed", unlocked: "hasUnlockedDoubts", description: "Ask questions across your PDFs and get answers with page references." },
  pdf: { name: "AI PDF Studio", limit: 5, used: "pdfGenerationsUsed", unlocked: "hasUnlockedPdf", description: "Format study notes, equations and code into printable PDFs." },
} as const;

export type ToolId = keyof typeof AI_TOOLS;
export type RazorpayPlanId = ToolId | "combo";
export type Access = Record<(typeof AI_TOOLS)[ToolId]["unlocked"], boolean>;
export type Usage = Record<(typeof AI_TOOLS)[ToolId]["used"], number>;
export const toolIds = Object.keys(AI_TOOLS) as ToolId[];
export const planIds: RazorpayPlanId[] = [...toolIds, "combo"];

export const RAZORPAY_PLANS = {
  exam_10q: { ...AI_TOOLS.exam_10q, amountPaise: 1900 },
  resume: { ...AI_TOOLS.resume, amountPaise: 1900 },
  doubts: { ...AI_TOOLS.doubts, amountPaise: 1900 },
  pdf: { ...AI_TOOLS.pdf, amountPaise: 1900 },
  combo: { name: "All four AI tools", amountPaise: 5900, description: "Unlimited exams, resumes, Ask Doubts and PDF Studio." },
};

export function isRazorpayPlanId(planId: string): planId is RazorpayPlanId {
  return Object.prototype.hasOwnProperty.call(RAZORPAY_PLANS, planId);
}

export function ownsPlan(profile: Access | null | undefined, id: RazorpayPlanId) {
  return (id === "combo" ? toolIds : [id]).every(key => profile?.[AI_TOOLS[key].unlocked]);
}

// Keep historical two-tool orders separate from the new four-tool bundle.
export function purchasedAccess(id: RazorpayPlanId, amount: number, currency: string) {
  if (currency !== "INR") throw new Error("Unexpected payment currency");
  if (id === "combo" && amount === 2900) {
    return { hasUnlockedTenQuestions: true, hasUnlockedResume: true };
  }
  if (amount !== RAZORPAY_PLANS[id].amountPaise) throw new Error("Unexpected payment amount");
  const flags: Partial<Access> = {};
  for (const key of id === "combo" ? toolIds : [id]) flags[AI_TOOLS[key].unlocked] = true;
  return flags;
}
