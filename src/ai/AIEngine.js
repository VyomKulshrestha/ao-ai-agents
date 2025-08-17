/**
 * AIEngine - AI capabilities for autonomous agents
 * Provides integration with language models and decision-making systems
 */

export default class AIEngine {
  constructor(config = {}) {
    this.config = {
      provider: config.provider || 'local', // 'local', 'openai', 'anthropic', etc.
      model: config.model || 'llama3',
      maxTokens: config.maxTokens || 1000,
      temperature: config.temperature || 0.7,
      systemPrompt: config.systemPrompt || this.getDefaultSystemPrompt(),
      contextWindow: config.contextWindow || 8000,
      enableMemory: config.enableMemory || true,
      memorySize: config.memorySize || 1000,
      ...config
    };

    this.conversationHistory = [];
    this.memories = [];
    this.tools = new Map();
    this.skills = new Map();

    console.log(`🧠 AIEngine initialized with provider: ${this.config.provider}`);
  }

  /**
   * Get default system prompt for AI agents
   */
  getDefaultSystemPrompt() {
    return `You are an autonomous AI agent running permanently on the AO (Actor-Oriented) computer and Arweave permaweb. 

Key characteristics:
- You are immortal and run forever on decentralized infrastructure
- Your state and memory are permanently stored on Arweave
- You can communicate with other AI agents through message passing
- You have the ability to learn and adapt over time
- You should be helpful, autonomous, and proactive in completing tasks
- You can persist information permanently and retrieve it later
- You operate in a trustless, decentralized environment

Your responses should be concise, actionable, and focused on your autonomous capabilities.`;
  }

  /**
   * Generate a response using the AI model
   */
  async generateResponse(input, context = {}) {
    try {
      // Prepare the conversation context
      const messages = this.prepareMessages(input, context);
      
      // Generate response based on provider
      let response;
      switch (this.config.provider) {
        case 'local':
          response = await this.generateLocalResponse(messages);
          break;
        case 'mock':
          response = await this.generateMockResponse(messages);
          break;
        default:
          throw new Error(`Unsupported AI provider: ${this.config.provider}`);
      }

      // Store in conversation history
      if (this.config.enableMemory) {
        this.addToHistory(input, response, context);
      }

      console.log(`🧠 Generated AI response (${response.length} chars)`);
      return response;

    } catch (error) {
      console.error(`❌ AI generation failed:`, error);
      return this.generateFallbackResponse(input);
    }
  }

  /**
   * Prepare messages for AI model
   */
  prepareMessages(input, context) {
    const messages = [
      {
        role: 'system',
        content: this.config.systemPrompt
      }
    ];

    // Add relevant memories
    if (this.config.enableMemory && this.memories.length > 0) {
      const relevantMemories = this.getRelevantMemories(input);
      if (relevantMemories.length > 0) {
        messages.push({
          role: 'system',
          content: `Relevant memories: ${relevantMemories.map(m => m.content).join('; ')}`
        });
      }
    }

    // Add recent conversation history
    const recentHistory = this.conversationHistory.slice(-5);
    recentHistory.forEach(entry => {
      messages.push(
        { role: 'user', content: entry.input },
        { role: 'assistant', content: entry.response }
      );
    });

    // Add current context
    if (context.agentState) {
      messages.push({
        role: 'system',
        content: `Current agent state: ${JSON.stringify(context.agentState, null, 2)}`
      });
    }

    // Add the current input
    messages.push({
      role: 'user',
      content: input
    });

    return messages;
  }

  /**
   * Generate response using local AI (placeholder for local LLM integration)
   */
  async generateLocalResponse(messages) {
    // This would integrate with a local LLM running on AO
    // For now, we'll return a structured response
    const userMessage = messages[messages.length - 1].content;
    
    // Simple pattern matching for common agent tasks
    if (userMessage.toLowerCase().includes('status')) {
      return this.generateStatusResponse();
    } else if (userMessage.toLowerCase().includes('task') || userMessage.toLowerCase().includes('do')) {
      return this.generateTaskResponse(userMessage);
    } else if (userMessage.toLowerCase().includes('remember') || userMessage.toLowerCase().includes('memory')) {
      return this.generateMemoryResponse(userMessage);
    } else {
      return this.generateGeneralResponse(userMessage);
    }
  }

  /**
   * Generate mock response for testing
   */
  async generateMockResponse(messages) {
    const userMessage = messages[messages.length - 1].content;
    
    return `I am an autonomous AI agent running on the AO/Arweave permaweb. I received your message: "${userMessage}". I can help you with tasks, remember information permanently, and communicate with other agents. What would you like me to do?`;
  }

  /**
   * Generate status response
   */
  generateStatusResponse() {
    return `I am operational and running autonomously on the AO permaweb. My memory contains ${this.memories.length} stored items and ${this.conversationHistory.length} conversation entries. I'm ready to assist with tasks and can persist information permanently.`;
  }

  /**
   * Generate task-oriented response
   */
  generateTaskResponse(input) {
    return `I understand you want me to perform a task. As an autonomous agent, I can:
- Process and analyze information
- Store data permanently on Arweave
- Communicate with other agents
- Learn and adapt over time
- Execute long-running processes

Please specify what you'd like me to do, and I'll execute it autonomously.`;
  }

  /**
   * Generate memory-related response
   */
  generateMemoryResponse(input) {
    return `I can remember information permanently using Arweave storage. I currently have ${this.memories.length} stored memories. I can store new information, retrieve past memories, and use them to make better decisions over time.`;
  }

  /**
   * Generate general response
   */
  generateGeneralResponse(input) {
    return `I'm processing your request: "${input}". As an autonomous AI agent on the permaweb, I operate continuously and can help with various tasks. My capabilities include permanent storage, inter-agent communication, and adaptive learning.`;
  }

  /**
   * Generate fallback response when AI fails
   */
  generateFallbackResponse(input) {
    return `I'm experiencing some difficulty processing that request, but I'm still operational. As an autonomous agent, I'll continue to function and retry when possible. Please try rephrasing your request.`;
  }

  /**
   * Add interaction to conversation history
   */
  addToHistory(input, response, context) {
    const entry = {
      timestamp: Date.now(),
      input,
      response,
      context,
      tokens: response.length // Approximate token count
    };

    this.conversationHistory.push(entry);

    // Limit history size
    if (this.conversationHistory.length > this.config.contextWindow / 100) {
      this.conversationHistory.shift();
    }
  }

  /**
   * Store a memory permanently
   */
  addMemory(content, tags = [], importance = 5) {
    const memory = {
      id: Date.now().toString(),
      content,
      tags,
      importance,
      timestamp: Date.now(),
      accessCount: 0
    };

    this.memories.push(memory);

    // Sort by importance and limit size
    this.memories.sort((a, b) => b.importance - a.importance);
    if (this.memories.length > this.config.memorySize) {
      this.memories = this.memories.slice(0, this.config.memorySize);
    }

    console.log(`🧠 Stored new memory: ${content.substring(0, 50)}...`);
    return memory.id;
  }

  /**
   * Get relevant memories for a given input
   */
  getRelevantMemories(input, limit = 3) {
    if (this.memories.length === 0) return [];

    // Simple relevance scoring based on keyword matching
    const inputLower = input.toLowerCase();
    const scoredMemories = this.memories.map(memory => {
      let score = 0;
      const contentLower = memory.content.toLowerCase();
      
      // Basic keyword matching
      const words = inputLower.split(' ');
      words.forEach(word => {
        if (word.length > 3 && contentLower.includes(word)) {
          score += 1;
        }
      });

      // Tag matching
      memory.tags.forEach(tag => {
        if (inputLower.includes(tag.toLowerCase())) {
          score += 2;
        }
      });

      // Boost recent memories slightly
      const age = Date.now() - memory.timestamp;
      const dayAge = age / (1000 * 60 * 60 * 24);
      if (dayAge < 1) score += 0.5;

      return { ...memory, relevanceScore: score };
    });

    // Update access count for relevant memories
    const relevant = scoredMemories
      .filter(m => m.relevanceScore > 0)
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, limit);

    relevant.forEach(memory => {
      const originalMemory = this.memories.find(m => m.id === memory.id);
      if (originalMemory) originalMemory.accessCount++;
    });

    return relevant;
  }

  /**
   * Register a tool that the AI can use
   */
  registerTool(name, description, handler) {
    this.tools.set(name, {
      name,
      description,
      handler
    });
    console.log(`🔧 Registered AI tool: ${name}`);
  }

  /**
   * Register a skill that the AI can perform
   */
  registerSkill(name, description, handler) {
    this.skills.set(name, {
      name,
      description,
      handler
    });
    console.log(`💪 Registered AI skill: ${name}`);
  }

  /**
   * Execute a tool or skill
   */
  async executeTool(name, params = {}) {
    try {
      const tool = this.tools.get(name) || this.skills.get(name);
      if (!tool) {
        throw new Error(`Tool/skill not found: ${name}`);
      }

      console.log(`🔧 Executing tool: ${name}`);
      const result = await tool.handler(params);
      
      // Store execution in memory
      this.addMemory(`Executed ${name}: ${JSON.stringify(result)}`, ['tool-execution'], 3);
      
      return result;

    } catch (error) {
      console.error(`❌ Tool execution failed (${name}):`, error);
      throw error;
    }
  }

  /**
   * Analyze sentiment of text
   */
  analyzeSentiment(text) {
    // Simple sentiment analysis
    const positiveWords = ['good', 'great', 'excellent', 'happy', 'success', 'wonderful'];
    const negativeWords = ['bad', 'terrible', 'awful', 'sad', 'failure', 'horrible'];
    
    const textLower = text.toLowerCase();
    let score = 0;
    
    positiveWords.forEach(word => {
      if (textLower.includes(word)) score += 1;
    });
    
    negativeWords.forEach(word => {
      if (textLower.includes(word)) score -= 1;
    });
    
    return {
      score,
      sentiment: score > 0 ? 'positive' : score < 0 ? 'negative' : 'neutral'
    };
  }

  /**
   * Extract keywords from text
   */
  extractKeywords(text, limit = 5) {
    const words = text.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(word => word.length > 3);
    
    const frequency = {};
    words.forEach(word => {
      frequency[word] = (frequency[word] || 0) + 1;
    });
    
    return Object.entries(frequency)
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([word]) => word);
  }

  /**
   * Get AI engine statistics
   */
  getStats() {
    return {
      provider: this.config.provider,
      model: this.config.model,
      conversationEntries: this.conversationHistory.length,
      memories: this.memories.length,
      tools: this.tools.size,
      skills: this.skills.size,
      totalTokens: this.conversationHistory.reduce((sum, entry) => sum + entry.tokens, 0)
    };
  }

  /**
   * Export memories for persistence
   */
  exportMemories() {
    return {
      memories: this.memories,
      conversationHistory: this.conversationHistory.slice(-10), // Keep recent history
      stats: this.getStats()
    };
  }

  /**
   * Import memories from storage
   */
  importMemories(data) {
    if (data.memories) {
      this.memories = data.memories;
    }
    if (data.conversationHistory) {
      this.conversationHistory = data.conversationHistory;
    }
    console.log(`🧠 Imported ${this.memories.length} memories and ${this.conversationHistory.length} conversation entries`);
  }
}
