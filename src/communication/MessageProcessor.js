/**
 * MessageProcessor - Handles inter-agent communication and message processing
 * Enables agents to communicate through AO's message passing system
 */

import { message, result } from '@permaweb/aoconnect';

export default class MessageProcessor {
  constructor(agent) {
    this.agent = agent;
    this.pendingMessages = [];
    this.messageHistory = [];
    this.subscriptions = new Map();
    this.config = {
      maxPendingMessages: 1000,
      maxHistorySize: 5000,
      retryAttempts: 3,
      retryDelay: 1000,
      ...(agent.config?.messaging || {})
    };

    console.log(`📡 MessageProcessor initialized for agent ${agent.name}`);
  }

  /**
   * Initialize message processing system
   */
  async initialize() {
    try {
      // Setup message polling if we have a process ID
      if (this.agent.processId) {
        this.startMessagePolling();
      }
      
      console.log(`✅ MessageProcessor initialized for agent ${this.agent.name}`);
    } catch (error) {
      console.error(`❌ Failed to initialize MessageProcessor:`, error);
      throw error;
    }
  }

  /**
   * Send a message to another agent or process
   */
  async sendMessage(target, messageData) {
    try {
      const messagePayload = {
        process: target.processId || target,
        tags: [
          { name: 'Action', value: 'Agent-Message' },
          { name: 'From-Agent', value: this.agent.id },
          { name: 'To-Agent', value: target.id || target },
          { name: 'Message-Type', value: messageData.type || 'general' },
          { name: 'Timestamp', value: Date.now().toString() }
        ],
        data: JSON.stringify({
          from: this.agent.id,
          fromName: this.agent.name,
          to: target.id || target,
          type: messageData.type || 'general',
          content: messageData.content,
          metadata: messageData.metadata || {},
          timestamp: Date.now()
        })
      };

      console.log(`📤 Sending message from ${this.agent.name} to ${target.id || target}`);
      
      // Send the message
      const messageId = await message(messagePayload);
      
      // Wait for result
      const messageResult = await result({
        message: messageId,
        process: target.processId || target
      });

      // Log the sent message
      this.logMessage({
        id: messageId,
        direction: 'outbound',
        target: target.id || target,
        type: messageData.type,
        content: messageData.content,
        timestamp: Date.now(),
        status: 'sent',
        result: messageResult
      });

      console.log(`✅ Message sent successfully: ${messageId}`);
      return { messageId, result: messageResult };

    } catch (error) {
      console.error(`❌ Failed to send message:`, error);
      
      // Add to retry queue
      this.addToPendingMessages({
        target,
        messageData,
        attempts: 0,
        lastError: error.message
      });
      
      throw error;
    }
  }

  /**
   * Process incoming messages
   */
  async processIncomingMessage(rawMessage) {
    try {
      // Parse the message
      const messageData = this.parseMessage(rawMessage);
      
      // Log the received message
      this.logMessage({
        id: rawMessage.id || Date.now().toString(),
        direction: 'inbound',
        source: messageData.from,
        type: messageData.type,
        content: messageData.content,
        timestamp: messageData.timestamp || Date.now(),
        status: 'received'
      });

      console.log(`📥 Processing message for ${this.agent.name}: ${messageData.type}`);
      
      // Route message to appropriate handler
      const response = await this.routeMessage(messageData);
      
      // Update message status
      this.updateMessageStatus(rawMessage.id, 'processed');
      
      return response;

    } catch (error) {
      console.error(`❌ Failed to process incoming message:`, error);
      this.updateMessageStatus(rawMessage.id, 'error', error.message);
      throw error;
    }
  }

  /**
   * Parse raw message into structured format
   */
  parseMessage(rawMessage) {
    try {
      // Handle different message formats
      if (typeof rawMessage.data === 'string') {
        return JSON.parse(rawMessage.data);
      } else if (typeof rawMessage === 'object' && rawMessage.content) {
        return rawMessage;
      } else {
        // Fallback for basic messages
        return {
          from: rawMessage.from || 'unknown',
          to: this.agent.id,
          type: rawMessage.type || 'general',
          content: rawMessage.content || rawMessage.data || rawMessage,
          timestamp: rawMessage.timestamp || Date.now()
        };
      }
    } catch (error) {
      console.error(`❌ Failed to parse message:`, error);
      throw new Error(`Invalid message format: ${error.message}`);
    }
  }

  /**
   * Route message to appropriate handler
   */
  async routeMessage(messageData) {
    try {
      // Check if there's a specific handler for this message type
      const handlerName = `handle${messageData.type.charAt(0).toUpperCase()}${messageData.type.slice(1)}Message`;
      
      if (typeof this.agent[handlerName] === 'function') {
        return await this.agent[handlerName](messageData);
      } else {
        // Use the default message handler
        return await this.agent.handleMessage(messageData);
      }
    } catch (error) {
      console.error(`❌ Error routing message:`, error);
      throw error;
    }
  }

  /**
   * Add message to pending queue for retry
   */
  addToPendingMessages(messageInfo) {
    if (this.pendingMessages.length >= this.config.maxPendingMessages) {
      console.warn(`⚠️ Pending message queue full, dropping oldest message`);
      this.pendingMessages.shift();
    }
    
    this.pendingMessages.push({
      ...messageInfo,
      queuedAt: Date.now()
    });
  }

  /**
   * Process pending messages with retry logic
   */
  async processPendingMessages() {
    if (this.pendingMessages.length === 0) return;

    console.log(`🔄 Processing ${this.pendingMessages.length} pending messages`);
    
    const messagesToProcess = [...this.pendingMessages];
    this.pendingMessages = [];

    for (const pendingMessage of messagesToProcess) {
      try {
        if (pendingMessage.attempts >= this.config.retryAttempts) {
          console.error(`❌ Message exceeded retry attempts:`, pendingMessage);
          continue;
        }

        // Wait before retry
        if (pendingMessage.attempts > 0) {
          await this.delay(this.config.retryDelay * pendingMessage.attempts);
        }

        await this.sendMessage(pendingMessage.target, pendingMessage.messageData);
        console.log(`✅ Retry successful for pending message`);

      } catch (error) {
        console.error(`❌ Retry failed for pending message:`, error);
        pendingMessage.attempts++;
        pendingMessage.lastError = error.message;
        this.addToPendingMessages(pendingMessage);
      }
    }
  }

  /**
   * Start polling for incoming messages
   */
  startMessagePolling() {
    // This would integrate with AO's message polling system
    // For now, we'll implement a basic polling mechanism
    console.log(`🔄 Started message polling for agent ${this.agent.name}`);
    
    // In a real implementation, this would connect to AO's message streams
    // setInterval(async () => {
    //   await this.pollForMessages();
    // }, 5000);
  }

  /**
   * Subscribe to specific message types
   */
  subscribe(messageType, handler) {
    if (!this.subscriptions.has(messageType)) {
      this.subscriptions.set(messageType, []);
    }
    this.subscriptions.get(messageType).push(handler);
    console.log(`🔔 Subscribed to message type: ${messageType}`);
  }

  /**
   * Unsubscribe from message types
   */
  unsubscribe(messageType, handler) {
    if (this.subscriptions.has(messageType)) {
      const handlers = this.subscriptions.get(messageType);
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
        console.log(`🔕 Unsubscribed from message type: ${messageType}`);
      }
    }
  }

  /**
   * Log message to history
   */
  logMessage(messageInfo) {
    if (this.messageHistory.length >= this.config.maxHistorySize) {
      this.messageHistory.shift();
    }
    
    this.messageHistory.push(messageInfo);
    
    // Update agent state
    if (!this.agent.state.messageStats) {
      this.agent.state.messageStats = {
        sent: 0,
        received: 0,
        errors: 0
      };
    }
    
    if (messageInfo.direction === 'outbound') {
      this.agent.state.messageStats.sent++;
    } else if (messageInfo.direction === 'inbound') {
      this.agent.state.messageStats.received++;
    }
    
    if (messageInfo.status === 'error') {
      this.agent.state.messageStats.errors++;
    }
  }

  /**
   * Update message status in history
   */
  updateMessageStatus(messageId, status, error = null) {
    const message = this.messageHistory.find(m => m.id === messageId);
    if (message) {
      message.status = status;
      if (error) message.error = error;
      message.updatedAt = Date.now();
    }
  }

  /**
   * Get message statistics
   */
  getMessageStats() {
    return {
      pending: this.pendingMessages.length,
      historySize: this.messageHistory.length,
      subscriptions: this.subscriptions.size,
      ...this.agent.state.messageStats
    };
  }

  /**
   * Utility function for delays
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Cleanup resources
   */
  async cleanup() {
    this.pendingMessages = [];
    this.subscriptions.clear();
    console.log(`🧹 MessageProcessor cleanup complete for agent ${this.agent.name}`);
  }
}
