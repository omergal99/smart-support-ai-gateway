import {
  BaseChatModel,
  BaseChatModelCallOptions,
} from '@langchain/core/language_models/chat_models';
import { AIMessage, BaseMessage } from '@langchain/core/messages';
import { ChatResult } from '@langchain/core/outputs';
import { ChatOpenAI } from '@langchain/openai';
import { config } from '../config.js';

class MockChatModel extends BaseChatModel {
  constructor() {
    super({});
  }

  _llmType(): string {
    return 'mock-chat-model';
  }

  async _generate(
    messages: BaseMessage[],
    _options?: BaseChatModelCallOptions,
  ): Promise<ChatResult> {
    const lastMessage = messages[messages.length - 1];
    const content =
      typeof lastMessage.content === 'string' ? lastMessage.content : JSON.stringify(lastMessage.content);

    const decision = buildMockDecision(content);

    return {
      generations: [
        {
          text: decision,
          message: new AIMessage(decision),
        },
      ],
    };
  }
}

function extractTicketText(prompt: string): string {
  const subjectMatch = prompt.match(/Subject:\s*(.+)/i);
  const descMatch = prompt.match(/Description:\s*(.+?)(?:\n\n|$)/is);
  const subject = subjectMatch?.[1]?.trim() ?? '';
  const description = descMatch?.[1]?.trim() ?? '';
  return `${subject} ${description}`.toLowerCase();
}

function buildMockDecision(prompt: string): string {
  const ticketText = extractTicketText(prompt);
  const lower = ticketText || prompt.toLowerCase();

  if (lower.includes('password') || lower.includes('reset')) {
    return JSON.stringify({
      action: 'resolve',
      confidence: 0.92,
      reasoning:
        'Password reset requests are covered by self-service documentation. Customer can use Forgot Password flow.',
      suggestedResponse:
        'You can reset your password using the "Forgot Password" link on our login page. The reset link is valid for 24 hours.',
      category: 'account_access',
    });
  }

  if (lower.includes('billing') || lower.includes('refund') || lower.includes('invoice')) {
    return JSON.stringify({
      action: 'resolve',
      confidence: 0.88,
      reasoning:
        'Billing inquiry matches knowledge base refund policy. Standard tier disputes under $50 are auto-resolved.',
      suggestedResponse:
        'Per our refund policy, standard accounts are eligible for a full refund within 14 days for plans under $50. You can download invoices from Settings > Billing.',
      category: 'billing',
    });
  }

  if (lower.includes('outage') || lower.includes('production') || lower.includes('down')) {
    return JSON.stringify({
      action: 'escalate',
      confidence: 0.95,
      reasoning:
        'Potential production outage detected. Requires engineering escalation per enterprise SLA guidelines.',
      suggestedResponse:
        'We are treating this as a priority incident. A senior engineer has been notified and will respond within our SLA window.',
      category: 'incident',
    });
  }

  if (lower.includes('vague') || lower.includes('not working')) {
    return JSON.stringify({
      action: 'request_info',
      confidence: 0.75,
      reasoning: 'Insufficient detail to diagnose. Need error logs and reproduction steps.',
      suggestedResponse:
        'Could you share the exact error message, steps to reproduce, and any relevant screenshots or logs?',
      category: 'support',
    });
  }

  return JSON.stringify({
    action: 'resolve',
    confidence: 0.8,
    reasoning: 'Ticket matched general support knowledge base content.',
    suggestedResponse:
      'Thank you for contacting SmartSupport. Based on our documentation, please try clearing your browser cache or checking our status page for known incidents.',
    category: 'general',
  });
}

let chatModel: BaseChatModel | null = null;

export function getChatModel(): BaseChatModel {
  if (chatModel) return chatModel;

  if (config.openai.apiKey) {
    chatModel = new ChatOpenAI({
      modelName: config.openai.model,
      temperature: 0.2,
      openAIApiKey: config.openai.apiKey,
      ...(config.openai.baseUrl
        ? { configuration: { baseURL: config.openai.baseUrl } }
        : {}),
    });
  } else {
    chatModel = new MockChatModel();
  }

  return chatModel;
}

export function resetChatModel(): void {
  chatModel = null;
}

export class MalformedJsonChatModel extends MockChatModel {
  private callCount = 0;

  async _generate(
    messages: BaseMessage[],
    options?: BaseChatModelCallOptions,
  ): Promise<ChatResult> {
    this.callCount += 1;
    if (this.callCount === 1) {
      return {
        generations: [
          {
            text: '{ "action": "resolve", invalid json here',
            message: new AIMessage('{ "action": "resolve", invalid json here'),
          },
        ],
      };
    }
    return super._generate(messages, options);
  }
}
