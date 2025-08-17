/**
 * Deployment script for AO AI Agents
 * Deploys agents to AO processes and manages their lifecycle
 */

import { connect, createDataItemSigner, spawn, message, result } from '@permaweb/aoconnect';
import { readFile } from 'fs/promises';
import { loadConfig } from '../src/utils/config.js';

class AODeployer {
  constructor() {
    this.ao = connect();
    this.config = null;
    this.deployedProcesses = new Map();
  }

  /**
   * Initialize deployer
   */
  async initialize() {
    console.log('🚀 Initializing AO Deployer...');
    
    this.config = await loadConfig();
    
    // Validate wallet
    if (!this.config.arweave.wallet) {
      throw new Error('Arweave wallet required for deployment. Set walletPath in config or ARWEAVE_WALLET_PATH environment variable.');
    }

    console.log('✅ Deployer initialized');
  }

  /**
   * Deploy all configured agents
   */
  async deployAll() {
    try {
      console.log('🚀 Starting deployment of all agents...');

      // Deploy research agents
      if (this.config.agents.research.enabled) {
        await this.deployResearchAgents();
      }

      // Deploy other agent types as they're implemented
      // if (this.config.agents.trading.enabled) {
      //   await this.deployTradingAgents();
      // }

      console.log(`✅ Deployment completed! ${this.deployedProcesses.size} processes deployed.`);
      
      // Save deployment info
      await this.saveDeploymentInfo();

    } catch (error) {
      console.error('❌ Deployment failed:', error);
      throw error;
    }
  }

  /**
   * Deploy research agents to AO
   */
  async deployResearchAgents() {
    const researchConfig = this.config.agents.research;
    
    console.log(`🔬 Deploying ${researchConfig.instances} research agent(s)...`);

    for (let i = 0; i < researchConfig.instances; i++) {
      await this.deployResearchAgent(i + 1);
    }
  }

  /**
   * Deploy a single research agent
   */
  async deployResearchAgent(instanceNumber) {
    try {
      const agentName = `ResearchAgent-${instanceNumber}`;
      console.log(`📡 Deploying ${agentName} to AO...`);

      // Create agent process
      const processId = await this.createAgentProcess(agentName, 'research');
      
      // Initialize agent in the process
      await this.initializeAgentProcess(processId, agentName, 'research');
      
      // Store deployment info
      this.deployedProcesses.set(processId, {
        name: agentName,
        type: 'research',
        instanceNumber,
        deployedAt: Date.now(),
        status: 'deployed'
      });

      console.log(`✅ ${agentName} deployed to process: ${processId}`);

    } catch (error) {
      console.error(`❌ Failed to deploy research agent ${instanceNumber}:`, error);
      throw error;
    }
  }

  /**
   * Create an AO process for an agent
   */
  async createAgentProcess(agentName, agentType) {
    try {
      console.log(`🏗️ Creating AO process for ${agentName}...`);

      // Create a data item signer from the wallet
      const signer = createDataItemSigner(this.config.arweave.wallet);

      // Spawn a new process
      const processId = await spawn({
        module: "cbn0KKrBZH7hdNkNokuXLtGryrWM--PjSTaO0nI9aEM", // AO Lua module
        scheduler: "_GQ33BkPtZrqxA84vM8Zk-N2aO0toNNu_C-l-rawrBA", // Default scheduler
        signer: signer,
        tags: [
          { name: "App-Name", value: "AO-AI-Agent" },
          { name: "Agent-Name", value: agentName },
          { name: "Agent-Type", value: agentType },
          { name: "Version", value: "1.0.0" }
        ]
      });

      console.log(`🎯 Process created: ${processId}`);
      return processId;

    } catch (error) {
      console.error(`❌ Failed to create process for ${agentName}:`, error);
      throw error;
    }
  }

  /**
   * Initialize agent code in the AO process
   */
  async initializeAgentProcess(processId, agentName, agentType) {
    try {
      console.log(`⚙️ Initializing ${agentName} in process ${processId}...`);

      // Load agent Lua code
      const agentCode = await this.generateAgentLuaCode(agentName, agentType);

      // Create a signer
      const signer = createDataItemSigner(this.config.arweave.wallet);

      // Send initialization message
      const messageId = await message({
        process: processId,
        signer: signer,
        tags: [
          { name: "Action", value: "Initialize" },
          { name: "Agent-Type", value: agentType }
        ],
        data: agentCode
      });

      // Wait for result
      const initResult = await result({
        message: messageId,
        process: processId
      });

      if (initResult.Error) {
        throw new Error(`Initialization failed: ${initResult.Error}`);
      }

      console.log(`✅ ${agentName} initialized successfully`);

    } catch (error) {
      console.error(`❌ Failed to initialize ${agentName}:`, error);
      throw error;
    }
  }

  /**
   * Generate Lua code for the agent
   */
  async generateAgentLuaCode(agentName, agentType) {
    // This would generate the appropriate Lua code for the AO process
    // For now, we'll return a basic template
    
    const luaTemplate = `
-- ${agentName} - AI Agent running on AO
-- Generated at: ${new Date().toISOString()}

local json = require("json")

-- Agent state
local Agent = {
    name = "${agentName}",
    type = "${agentType}",
    id = "${agentName.toLowerCase().replace(/[^a-z0-9]/g, '-')}",
    state = {},
    initialized = false,
    lastActivity = 0
}

-- Initialize agent
function Agent:init()
    self.initialized = true
    self.lastActivity = os.time()
    self.state = {
        startTime = os.time(),
        messageCount = 0,
        research = {
            findings = {},
            topics = ${JSON.stringify(this.config.agents.research.topics)},
            lastResearchTime = 0
        }
    }
    print("Agent " .. self.name .. " initialized")
end

-- Handle incoming messages
function Agent:handleMessage(msg)
    self.lastActivity = os.time()
    self.state.messageCount = self.state.messageCount + 1
    
    local action = msg.Tags.Action or "Unknown"
    
    if action == "Initialize" then
        self:init()
        return json.encode({status = "initialized", agent = self.name})
    elseif action == "Status" then
        return json.encode(self:getStatus())
    elseif action == "Research" then
        return json.encode(self:performResearch(msg.Data))
    else
        return json.encode({status = "received", action = action, agent = self.name})
    end
end

-- Get agent status
function Agent:getStatus()
    return {
        name = self.name,
        type = self.type,
        id = self.id,
        initialized = self.initialized,
        lastActivity = self.lastActivity,
        uptime = os.time() - (self.state.startTime or os.time()),
        messageCount = self.state.messageCount,
        state = self.state
    }
end

-- Perform research (placeholder)
function Agent:performResearch(query)
    print("Performing research: " .. (query or "general"))
    
    -- Simulate research process
    local finding = {
        query = query or "general",
        timestamp = os.time(),
        status = "completed",
        results = "Research finding for: " .. (query or "general")
    }
    
    table.insert(self.state.research.findings, finding)
    self.state.research.lastResearchTime = os.time()
    
    return {
        status = "research_completed",
        agent = self.name,
        finding = finding
    }
end

-- Message handler for AO
Handlers.add(
    "AgentMessage",
    Handlers.utils.hasMatchingTag("Action", function(val) return val ~= nil end),
    function(msg)
        local response = Agent:handleMessage(msg)
        Handlers.utils.reply(response)(msg)
    end
)

-- Heartbeat process
Handlers.add(
    "Heartbeat",
    function(msg)
        return msg.From == ao.id and msg.Tags.Action == "Heartbeat"
    end,
    function(msg)
        if Agent.initialized then
            Agent.lastActivity = os.time()
            print("Heartbeat: " .. Agent.name .. " is alive")
        end
    end
)

-- Auto-initialize
Agent:init()

print("${agentName} loaded and ready")
`;

    return luaTemplate;
  }

  /**
   * Save deployment information
   */
  async saveDeploymentInfo() {
    try {
      const { writeFile } = await import('fs/promises');
      
      const deploymentInfo = {
        deployedAt: Date.now(),
        deployer: 'AO-AI-Agents',
        version: '1.0.0',
        processes: Object.fromEntries(this.deployedProcesses)
      };

      await writeFile('deployment.json', JSON.stringify(deploymentInfo, null, 2));
      console.log('💾 Deployment info saved to deployment.json');

    } catch (error) {
      console.error('❌ Failed to save deployment info:', error);
    }
  }

  /**
   * Check status of deployed agents
   */
  async checkAgentStatus(processId) {
    try {
      const signer = createDataItemSigner(this.config.arweave.wallet);

      const messageId = await message({
        process: processId,
        signer: signer,
        tags: [{ name: "Action", value: "Status" }],
        data: ""
      });

      const statusResult = await result({
        message: messageId,
        process: processId
      });

      return JSON.parse(statusResult.Output);

    } catch (error) {
      console.error(`❌ Failed to check status for process ${processId}:`, error);
      return { error: error.message };
    }
  }

  /**
   * Monitor all deployed agents
   */
  async monitorAgents() {
    console.log('📊 Monitoring deployed agents...');

    for (const [processId, agentInfo] of this.deployedProcesses) {
      try {
        const status = await this.checkAgentStatus(processId);
        console.log(`${agentInfo.name} (${processId}):`, status);
      } catch (error) {
        console.error(`❌ Monitoring failed for ${agentInfo.name}:`, error);
      }
    }
  }
}

// Command line interface
async function main() {
  const command = process.argv[2] || 'deploy';
  
  try {
    const deployer = new AODeployer();
    await deployer.initialize();

    switch (command) {
      case 'deploy':
        await deployer.deployAll();
        break;
      
      case 'monitor':
        await deployer.monitorAgents();
        break;
      
      case 'status':
        // Load existing deployment info and check status
        try {
          const deploymentData = await readFile('deployment.json', 'utf8');
          const deployment = JSON.parse(deploymentData);
          
          for (const [processId, agentInfo] of Object.entries(deployment.processes)) {
            const status = await deployer.checkAgentStatus(processId);
            console.log(`${agentInfo.name} (${processId}):`, status);
          }
        } catch (error) {
          console.error('❌ No deployment found. Run "npm run deploy" first.');
        }
        break;
      
      default:
        console.log(`
Usage: node scripts/deploy.js [command]

Commands:
  deploy    Deploy all configured agents to AO (default)
  monitor   Monitor deployed agents
  status    Check status of deployed agents

Examples:
  npm run deploy        # Deploy all agents
  node scripts/deploy.js monitor
        `);
    }

  } catch (error) {
    console.error('❌ Deployment script failed:', error);
    process.exit(1);
  }
}

// Run if this is the main module
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { AODeployer };
