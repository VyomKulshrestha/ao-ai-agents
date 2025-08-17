/**
 * Main entry point for AO AI Agents
 * Manages agent lifecycle and provides a central control system
 */

import ResearchAgent from '../agents/ResearchAgent.js';
import { loadConfig } from './utils/config.js';

class AgentManager {
  constructor() {
    this.agents = new Map();
    this.config = null;
    this.isRunning = false;
    
    console.log('🎛️ AgentManager initialized');
  }

  /**
   * Initialize the agent manager
   */
  async initialize() {
    try {
      console.log('🚀 Initializing AO AI Agents system...');
      
      // Load configuration
      this.config = await loadConfig();
      console.log('📋 Configuration loaded');

      // Setup signal handlers for graceful shutdown
      this.setupSignalHandlers();

      console.log('✅ AgentManager initialized successfully');
      
    } catch (error) {
      console.error('❌ Failed to initialize AgentManager:', error);
      throw error;
    }
  }

  /**
   * Start all configured agents
   */
  async startAgents() {
    try {
      console.log('🤖 Starting AI agents...');
      this.isRunning = true;

      // Start research agents
      if (this.config.agents.research.enabled) {
        await this.startResearchAgents();
      }

      // Start other agent types here as they're implemented
      // if (this.config.agents.trading.enabled) {
      //   await this.startTradingAgents();
      // }

      console.log(`✅ All agents started successfully (${this.agents.size} total)`);
      
      // Start monitoring
      this.startMonitoring();

    } catch (error) {
      console.error('❌ Failed to start agents:', error);
      throw error;
    }
  }

  /**
   * Start research agents
   */
  async startResearchAgents() {
    const researchConfig = this.config.agents.research;
    
    for (let i = 0; i < researchConfig.instances; i++) {
      const agentConfig = {
        id: `research-agent-${i + 1}`,
        name: `ResearchAgent-${i + 1}`,
        topics: researchConfig.topics,
        researchInterval: researchConfig.interval,
        arweave: this.config.arweave,
        ai: researchConfig.ai,
        ...researchConfig.agentConfig
      };

      const agent = new ResearchAgent(agentConfig);
      await agent.initialize();
      
      this.agents.set(agent.id, agent);
      console.log(`🔬 Started ${agent.name} (${agent.id})`);
    }
  }

  /**
   * Start monitoring system
   */
  startMonitoring() {
    console.log('📊 Starting monitoring system...');
    
    // Agent health monitoring
    setInterval(async () => {
      await this.monitorAgentHealth();
    }, 60000); // Every minute

    // System statistics
    setInterval(async () => {
      await this.logSystemStats();
    }, 300000); // Every 5 minutes

    console.log('✅ Monitoring system started');
  }

  /**
   * Monitor agent health
   */
  async monitorAgentHealth() {
    const healthChecks = [];
    
    for (const [agentId, agent] of this.agents) {
      try {
        const status = agent.getStatus();
        const timeSinceLastActivity = Date.now() - status.lastActivity;
        
        if (timeSinceLastActivity > 120000) { // 2 minutes
          console.warn(`⚠️ Agent ${agentId} may be unhealthy - last activity: ${new Date(status.lastActivity)}`);
        }

        healthChecks.push({
          agentId,
          status: 'healthy',
          lastActivity: status.lastActivity,
          uptime: status.uptime,
          isActive: status.isActive
        });

      } catch (error) {
        console.error(`❌ Health check failed for agent ${agentId}:`, error);
        healthChecks.push({
          agentId,
          status: 'error',
          error: error.message
        });
      }
    }

    // Log overall health status
    const healthyCount = healthChecks.filter(check => check.status === 'healthy').length;
    console.log(`💚 Agent health check: ${healthyCount}/${this.agents.size} agents healthy`);
  }

  /**
   * Log system statistics
   */
  async logSystemStats() {
    const stats = {
      timestamp: Date.now(),
      totalAgents: this.agents.size,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      agents: {}
    };

    for (const [agentId, agent] of this.agents) {
      try {
        stats.agents[agentId] = agent.getStatus();
        
        // Get additional stats for research agents
        if (agent instanceof ResearchAgent) {
          stats.agents[agentId].research = agent.getResearchStats().research;
        }
      } catch (error) {
        stats.agents[agentId] = { error: error.message };
      }
    }

    console.log('📊 System Stats:', JSON.stringify(stats, null, 2));
  }

  /**
   * Send message to an agent
   */
  async sendMessageToAgent(agentId, message) {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`);
    }

    return await agent.handleMessage(message);
  }

  /**
   * Get agent by ID
   */
  getAgent(agentId) {
    return this.agents.get(agentId);
  }

  /**
   * List all agents
   */
  listAgents() {
    return Array.from(this.agents.entries()).map(([id, agent]) => ({
      id,
      name: agent.name,
      status: agent.getStatus()
    }));
  }

  /**
   * Stop a specific agent
   */
  async stopAgent(agentId) {
    const agent = this.agents.get(agentId);
    if (!agent) {
      throw new Error(`Agent not found: ${agentId}`);
    }

    await agent.shutdown();
    this.agents.delete(agentId);
    console.log(`🛑 Stopped agent: ${agentId}`);
  }

  /**
   * Stop all agents gracefully
   */
  async stopAllAgents() {
    console.log('🛑 Stopping all agents...');
    this.isRunning = false;

    const shutdownPromises = Array.from(this.agents.values()).map(agent => 
      agent.shutdown().catch(error => 
        console.error(`❌ Error stopping agent ${agent.id}:`, error)
      )
    );

    await Promise.all(shutdownPromises);
    this.agents.clear();
    
    console.log('✅ All agents stopped');
  }

  /**
   * Setup signal handlers for graceful shutdown
   */
  setupSignalHandlers() {
    const gracefulShutdown = async (signal) => {
      console.log(`\n🛑 Received ${signal}, initiating graceful shutdown...`);
      
      try {
        await this.stopAllAgents();
        console.log('✅ Graceful shutdown completed');
        process.exit(0);
      } catch (error) {
        console.error('❌ Error during shutdown:', error);
        process.exit(1);
      }
    };

    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    
    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      console.error('❌ Uncaught Exception:', error);
      gracefulShutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
      gracefulShutdown('unhandledRejection');
    });
  }

  /**
   * Get system status
   */
  getSystemStatus() {
    return {
      isRunning: this.isRunning,
      totalAgents: this.agents.size,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      agents: this.listAgents()
    };
  }
}

// Main execution
async function main() {
  try {
    console.log('🌐 Starting AO AI Agents - Revolutionary Permaweb Agents');
    console.log('🚀 Built on AO (Actor-Oriented Computer) + Arweave Permanent Storage');
    console.log('═'.repeat(60));

    const manager = new AgentManager();
    await manager.initialize();
    await manager.startAgents();

    console.log('═'.repeat(60));
    console.log('🎉 AO AI Agents system is now running!');
    console.log('💾 All agent data is permanently stored on Arweave');
    console.log('🔄 Agents will run forever on the permaweb');
    console.log('═'.repeat(60));

    // Keep the process running
    process.on('SIGINT', () => {
      console.log('\n👋 Goodbye! Agents will continue running on the permaweb...');
    });

  } catch (error) {
    console.error('❌ Failed to start AO AI Agents system:', error);
    process.exit(1);
  }
}

// Export for testing and external use
export { AgentManager };

// Run if this is the main module
if (import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))) {
  main();
}
