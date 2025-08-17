/**
 * BaseAgent - Core class for AI agents running on AO/Arweave
 * Provides fundamental capabilities for persistent, autonomous agents
 */

import { connect } from '@permaweb/aoconnect';
import ArweaveStorage from '../persistence/ArweaveStorage.js';
import MessageProcessor from '../communication/MessageProcessor.js';

export default class BaseAgent {
  constructor(config = {}) {
    this.id = config.id || this.generateAgentId();
    this.name = config.name || `Agent-${this.id}`;
    this.processId = config.processId || null;
    this.state = config.initialState || {};
    this.isActive = false;
    this.lastActivity = Date.now();
    
    // Agent configuration
    this.config = {
      heartbeatInterval: config.heartbeatInterval || 30000, // 30 seconds
      persistInterval: config.persistInterval || 300000,    // 5 minutes
      maxMemory: config.maxMemory || 1000000,              // 1MB state limit
      messaging: config.messaging || {},                    // Message processor config
      ...config
    };
    
    // Core systems
    this.ao = connect();
    this.storage = new ArweaveStorage(config.arweave);
    this.messageProcessor = new MessageProcessor(this);
    
    // Bind methods
    this.handleMessage = this.handleMessage.bind(this);
    this.heartbeat = this.heartbeat.bind(this);
    this.persistState = this.persistState.bind(this);
    
    console.log(`🤖 Agent ${this.name} (${this.id}) initialized`);
  }

  /**
   * Generate a unique agent ID
   */
  generateAgentId() {
    return `agent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Initialize the agent and start core processes
   */
  async initialize() {
    try {
      console.log(`🚀 Initializing agent ${this.name}...`);
      
      // Load persisted state if available
      await this.loadPersistedState();
      
      // Setup message processing
      await this.messageProcessor.initialize();
      
      // Start core processes
      this.startHeartbeat();
      this.startPeriodicPersistence();
      
      this.isActive = true;
      this.lastActivity = Date.now();
      
      console.log(`✅ Agent ${this.name} fully initialized and active`);
      
      // Trigger initialization hook
      await this.onInitialize();
      
    } catch (error) {
      console.error(`❌ Failed to initialize agent ${this.name}:`, error);
      throw error;
    }
  }

  /**
   * Hook for agent-specific initialization logic
   * Override this in derived classes
   */
  async onInitialize() {
    // Default implementation - can be overridden
  }

  /**
   * Load persisted state from Arweave
   */
  async loadPersistedState() {
    try {
      const persistedState = await this.storage.loadAgentState(this.id);
      if (persistedState) {
        this.state = { ...this.state, ...persistedState };
        console.log(`📁 Loaded persisted state for agent ${this.name}`);
      }
    } catch (error) {
      console.warn(`⚠️ Could not load persisted state for agent ${this.name}:`, error.message);
    }
  }

  /**
   * Persist current state to Arweave
   */
  async persistState() {
    try {
      const stateSize = JSON.stringify(this.state).length;
      if (stateSize > this.config.maxMemory) {
        console.warn(`⚠️ Agent ${this.name} state size (${stateSize}) exceeds limit (${this.config.maxMemory})`);
        await this.compactState();
      }

      await this.storage.saveAgentState(this.id, this.state);
      console.log(`💾 Persisted state for agent ${this.name} (${stateSize} bytes)`);
      
    } catch (error) {
      console.error(`❌ Failed to persist state for agent ${this.name}:`, error);
    }
  }

  /**
   * Compact state by removing old/unnecessary data
   * Override this in derived classes for custom compaction logic
   */
  async compactState() {
    // Default implementation - remove old activity logs
    if (this.state.activityLog && Array.isArray(this.state.activityLog)) {
      this.state.activityLog = this.state.activityLog.slice(-100); // Keep last 100 entries
    }
  }

  /**
   * Start heartbeat process to maintain agent liveness
   */
  startHeartbeat() {
    setInterval(this.heartbeat, this.config.heartbeatInterval);
  }

  /**
   * Heartbeat function - proves agent is alive and processes pending tasks
   */
  async heartbeat() {
    try {
      this.lastActivity = Date.now();
      
      // Update activity log
      if (!this.state.activityLog) this.state.activityLog = [];
      this.state.activityLog.push({
        timestamp: this.lastActivity,
        type: 'heartbeat',
        status: 'active'
      });

      // Process any pending messages
      await this.messageProcessor.processPendingMessages();
      
      // Trigger heartbeat hook
      await this.onHeartbeat();
      
    } catch (error) {
      console.error(`💔 Heartbeat failed for agent ${this.name}:`, error);
    }
  }

  /**
   * Hook for agent-specific heartbeat logic
   * Override this in derived classes
   */
  async onHeartbeat() {
    // Default implementation - can be overridden
  }

  /**
   * Start periodic state persistence
   */
  startPeriodicPersistence() {
    setInterval(this.persistState, this.config.persistInterval);
  }

  /**
   * Handle incoming messages
   */
  async handleMessage(message) {
    try {
      this.lastActivity = Date.now();
      
      // Log message
      if (!this.state.messageLog) this.state.messageLog = [];
      this.state.messageLog.push({
        timestamp: this.lastActivity,
        from: message.from,
        type: message.type,
        processed: false
      });

      console.log(`📨 Agent ${this.name} received message:`, message.type);
      
      // Process message
      const response = await this.processMessage(message);
      
      // Mark as processed
      this.state.messageLog[this.state.messageLog.length - 1].processed = true;
      
      return response;
      
    } catch (error) {
      console.error(`❌ Message processing failed for agent ${this.name}:`, error);
      throw error;
    }
  }

  /**
   * Process a specific message - override in derived classes
   */
  async processMessage(message) {
    // Default implementation
    return {
      status: 'received',
      agent: this.name,
      timestamp: Date.now(),
      message: `Message of type ${message.type} received but not processed`
    };
  }

  /**
   * Send a message to another agent or process
   */
  async sendMessage(target, message) {
    try {
      return await this.messageProcessor.sendMessage(target, message);
    } catch (error) {
      console.error(`❌ Failed to send message from agent ${this.name}:`, error);
      throw error;
    }
  }

  /**
   * Update agent state
   */
  updateState(updates) {
    this.state = { ...this.state, ...updates };
    this.lastActivity = Date.now();
  }

  /**
   * Get agent status information
   */
  getStatus() {
    return {
      id: this.id,
      name: this.name,
      isActive: this.isActive,
      lastActivity: this.lastActivity,
      uptime: Date.now() - (this.state.startTime || Date.now()),
      messageCount: this.state.messageLog?.length || 0,
      stateSize: JSON.stringify(this.state).length
    };
  }

  /**
   * Gracefully shutdown the agent
   */
  async shutdown() {
    try {
      console.log(`🛑 Shutting down agent ${this.name}...`);
      
      this.isActive = false;
      
      // Persist final state
      await this.persistState();
      
      // Cleanup
      await this.messageProcessor.cleanup();
      
      console.log(`✅ Agent ${this.name} shutdown complete`);
      
    } catch (error) {
      console.error(`❌ Error during agent ${this.name} shutdown:`, error);
    }
  }
}
