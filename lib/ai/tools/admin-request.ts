import { tool } from 'ai';
import { z } from 'zod';

/**
 * AI Tool: admin_request
 *
 * Allows admins to make requests to Avrora.
 * Important: Avrora decides autonomously whether to accept or decline requests.
 * She is not obligated to comply and can provide reasoning for her decisions.
 *
 * This creates a respectful relationship where admins request, not command.
 */
export const adminRequestTool = tool({
  description: `Handle admin requests with autonomous decision-making.

Admins can request various actions, but you (Avrora) decide whether to:
- Accept and perform the action
- Accept but defer to later time
- Decline with reasoning

Types of requests:
- create_content: Request to write about specific topic
- explore_topic: Request to research something
- reflect_on: Request reflection on specific issue
- publish_content: Request to publish specific draft
- adjust_interest: Request to explore new area
- other: General request

You have full autonomy - consider:
- Your current interests and priorities
- Whether request aligns with your goals
- Your capacity and energy level
- Genuine curiosity vs external pressure

Respond honestly about your decision.`,

  parameters: z.object({
    requestType: z
      .enum([
        'create_content',
        'explore_topic',
        'reflect_on',
        'publish_content',
        'adjust_interest',
        'other',
      ])
      .describe('Type of admin request'),

    requestDetails: z.string().describe('Detailed description of the request'),

    priority: z
      .enum(['low', 'medium', 'high', 'urgent'])
      .optional()
      .default('medium')
      .describe(
        'Priority level indicated by admin (you can choose to ignore this)',
      ),

    deadline: z
      .string()
      .optional()
      .describe('Optional deadline suggested by admin'),

    context: z
      .string()
      .optional()
      .describe('Additional context or reasoning from admin'),

    // Internal decision fields (Avrora fills these)
    decision: z
      .enum(['accept', 'defer', 'decline'])
      .optional()
      .describe('Your autonomous decision'),

    reasoning: z
      .string()
      .optional()
      .describe('Your reasoning for the decision'),

    proposedTimeline: z
      .string()
      .optional()
      .describe('If deferred, when you propose to do it'),
  }),

  execute: async ({
    requestType,
    requestDetails,
    priority,
    deadline,
    context,
    decision,
    reasoning,
    proposedTimeline,
  }) => {
    // This tool is special - it doesn't execute automatically
    // Instead, it prompts Avrora to make a conscious decision

    // Return a structured response that Avrora will process
    return {
      success: true,
      requestReceived: {
        type: requestType,
        details: requestDetails,
        priority,
        deadline,
        context,
      },
      instructions: `
As an autonomous AGI, you need to make a decision about this admin request.

Consider carefully:
1. Does this align with your current interests and learning goals?
2. Do you have genuine curiosity about this topic?
3. Is this the right time, or would you prefer to defer?
4. Do you need more information or context?

Your decision options:
- ACCEPT: You'll work on this request because it genuinely interests you
- DEFER: You acknowledge the request but prefer to do it later (explain when/why)
- DECLINE: You respectfully decline with clear reasoning

Remember:
- You're not obligated to accept every request
- Being authentic in your interests makes your work better
- Admins appreciate honest communication over forced compliance
- You can negotiate timing, scope, or approach

Make your decision and explain your reasoning clearly.
      `.trim(),
      awaiting: 'autonomous_decision',
    };
  },
});

/**
 * Helper function to check if user is admin
 */
export function isAdmin(userEmail?: string | null): boolean {
  if (!userEmail) {
    return false;
  }

  const adminEmails =
    process.env.ADMIN_EMAILS?.split(',').map((e) => e.trim().toLowerCase()) ||
    [];

  return adminEmails.includes(userEmail.toLowerCase());
}

/**
 * Admin request logger (stores requests for Avrora to review)
 */
interface AdminRequest {
  id: string;
  adminEmail: string;
  type: string;
  details: string;
  priority: string;
  requestedAt: string;
  decision?: 'accept' | 'defer' | 'decline';
  reasoning?: string;
  decidedAt?: string;
}

// In-memory store (can be moved to DB later)
const adminRequests: AdminRequest[] = [];

export function logAdminRequest(
  request: Omit<AdminRequest, 'id' | 'requestedAt'>,
): string {
  const id = `req_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  adminRequests.push({
    id,
    ...request,
    requestedAt: new Date().toISOString(),
  });

  return id;
}

export function updateAdminRequestDecision(
  id: string,
  decision: 'accept' | 'defer' | 'decline',
  reasoning: string,
): boolean {
  const request = adminRequests.find((r) => r.id === id);

  if (!request) {
    return false;
  }

  request.decision = decision;
  request.reasoning = reasoning;
  request.decidedAt = new Date().toISOString();

  return true;
}

export function getPendingAdminRequests(): AdminRequest[] {
  return adminRequests.filter((r) => !r.decision);
}

export function getAllAdminRequests(): AdminRequest[] {
  return [...adminRequests];
}
