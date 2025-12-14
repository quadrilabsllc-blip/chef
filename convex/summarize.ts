import { v } from "convex/values";
import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { OpenAI } from "openai";
import { internal } from "./_generated/api";

const SUMMARIZE_SYSTEM_PROMPT = `You are a helpful assistant that given a users' prompt, summarizes it into 5 words
or less. These summaries should be a short description of the feature/bug a user is trying to work on.
You should not include any punctuation in your summaries. Always capitalize the first letter of your summary
and the rest of the summary should be lowercase. Here are a few examples of good summaries:
#1
User's prompt: "Create a nice landing page for the notion clone that has a clear CTA and hero section."
Summary: "Update landing page
#2
User's prompt: "Fix bug where the slack chat won't auto-scroll to the bottom when a new message is sent."
Summary: "Fix auto-scroll bug"
#3
User's prompt: "Build a simple splitwise clone that has groups and allows users to split expenses."
Summary: "Splitwise clone"
`;

export const getUserApiKey = internalQuery({
  args: { chatMessageId: v.id("chatMessagesStorageState") },
  handler: async (ctx, args) => {
    // Get the chat message storage state
    const chatMessageStorageState = await ctx.db.get(args.chatMessageId);
    if (!chatMessageStorageState) {
      throw new Error("Chat message storage state not found");
    }

    // Get the chat to which this message belongs
    const chat = await ctx.db.get(chatMessageStorageState.chatId);
    if (!chat) {
      throw new Error("Chat not found");
    }

    // Get the session that created this chat
    const session = await ctx.db.get(chat.creatorId);
    if (!session || !session.memberId) {
      throw new Error("Session or member not found");
    }

    // Get the member to retrieve their API key
    const member = await ctx.db.get(session.memberId);
    if (!member) {
      throw new Error("Member not found");
    }

    // Return the user's API key configuration if available
    return {
      openai: member.apiKey?.openai || null,
      customOpenAI: member.apiKey?.customOpenAI || null,
      qwen: member.apiKey?.qwen || null
    };
  },
});

export const firstMessage = internalAction({
  args: { chatMessageId: v.id("chatMessagesStorageState"), message: v.string() },
  handler: async (ctx, args) => {
    const { chatMessageId, message } = args;
    
    // Get the user's API key configuration
    const userApiKeyConfig = await ctx.runQuery(internal.summarize.getUserApiKey, { chatMessageId });
    
    // Use the Qwen configuration if available, otherwise try custom OpenAI, then standard OpenAI, then environment variable
    let apiKey;
    let baseURL;
    
    if (userApiKeyConfig.qwen) {
      // Use Qwen configuration
      apiKey = userApiKeyConfig.qwen;
      baseURL = process.env.QWEN_BASE_URL || 'https://portal.qwen.ai/v1'; // Default Qwen base URL
    } else if (userApiKeyConfig.customOpenAI && userApiKeyConfig.customOpenAI.apiKey) {
      // Use custom OpenAI configuration
      apiKey = userApiKeyConfig.customOpenAI.apiKey;
      baseURL = userApiKeyConfig.customOpenAI.baseURL;
    } else if (userApiKeyConfig.openai) {
      // Use standard OpenAI key
      apiKey = userApiKeyConfig.openai;
    } else {
      // Fall back to environment variable
      apiKey = process.env.OPENAI_API_KEY || null;
      baseURL = process.env.OPENAI_BASE_URL || undefined; // Use default OpenAI base URL
    }
    
    if (!apiKey) {
      throw new Error("No OpenAI API key available");
    }

    // Create OpenAI client with appropriate configuration
    const openai = new OpenAI({
      apiKey: apiKey,
      ...(baseURL && { baseURL: baseURL })
    });
    
    // Determine the appropriate model based on the API key provider
    let model = "gpt-4.1-mini"; // default fallback
    
    if (userApiKeyConfig.qwen) {
      // Use a model that works with Qwen API
      model = process.env.QWEN_MODEL || "qwen3-coder-plus";
    } else if (userApiKeyConfig.customOpenAI && userApiKeyConfig.customOpenAI.model) {
      // Use the custom OpenAI model if specified
      model = userApiKeyConfig.customOpenAI.model;
    } else if (userApiKeyConfig.openai) {
      // Use a model appropriate for standard OpenAI
      model = process.env.OPENAI_MODEL || "gpt-4.1-mini";
    } else {
      // If no specific provider key is available, use environment variable
      model = process.env.MODEL || "gpt-4.1-mini";
    }

    const response = await openai.chat.completions.create({
      model: model,
      messages: [
        {
          role: "system",
          content: SUMMARIZE_SYSTEM_PROMPT, // Fixed constant name
        },
        { role: "user", content: message },
      ],
    });
    if (!response.choices[0].message.content) {
      throw new Error("Failed to summarize message");
    }
    const summary = response.choices[0].message.content;
    await ctx.runMutation(internal.summarize.saveMessageSummary, {
      chatMessageId,
      summary,
    });
  },
});

export const saveMessageSummary = internalMutation({
  args: { chatMessageId: v.id("chatMessagesStorageState"), summary: v.string() },
  handler: async (ctx, args) => {
    const { chatMessageId, summary } = args;
    await ctx.db.patch(chatMessageId, {
      description: summary,
    });
  },
});
