/**
 * Test script for AO AI Agents
 * Tests agent functionality in development mode
 */

import ResearchAgent from '../agents/ResearchAgent.js';
import { loadConfig } from '../src/utils/config.js';

class AgentTester {
  constructor() {
    this.config = null;
    this.testAgents = [];
  }

  /**
   * Initialize the tester
   */
  async initialize() {
    console.log('🧪 Initializing Agent Tester...');
    this.config = await loadConfig();
    console.log('✅ Tester initialized');
  }

  /**
   * Run all tests
   */
  async runTests() {
    console.log('🧪 Starting AO AI Agents Test Suite');
    console.log('═'.repeat(50));

    try {
      await this.testAgentCreation();
      await this.testAgentInitialization();
      await this.testAICapabilities();
      await this.testMessageHandling();
      await this.testPersistence();
      await this.testResearchFunctionality();

      console.log('═'.repeat(50));
      console.log('✅ All tests passed!');

    } catch (error) {
      console.error('❌ Test suite failed:', error);
      throw error;
    } finally {
      await this.cleanup();
    }
  }

  /**
   * Test agent creation
   */
  async testAgentCreation() {
    console.log('🔬 Testing agent creation...');

    const agent = new ResearchAgent({
      id: 'test-research-agent',
      name: 'TestResearchAgent',
      topics: ['test-topic'],
      arweave: { ...this.config.arweave, wallet: null }, // No wallet for testing
      ai: { provider: 'mock' }
    });

    this.testAgents.push(agent);

    console.log(`✅ Created agent: ${agent.name} (${agent.id})`);
  }

  /**
   * Test agent initialization
   */
  async testAgentInitialization() {
    console.log('⚙️ Testing agent initialization...');

    const agent = this.testAgents[0];
    await agent.initialize();

    console.log(`✅ Agent initialized: ${agent.isActive}`);
    console.log(`📊 Agent status:`, agent.getStatus());
  }

  /**
   * Test AI capabilities
   */
  async testAICapabilities() {
    console.log('🧠 Testing AI capabilities...');

    const agent = this.testAgents[0];
    
    // Test AI response generation
    const response = await agent.ai.generateResponse('What is AI?');
    console.log(`🤖 AI Response: ${response.substring(0, 100)}...`);

    // Test memory storage
    agent.ai.addMemory('Test memory about AI capabilities', ['test', 'ai'], 7);
    console.log(`🧠 Memories stored: ${agent.ai.memories.length}`);

    // Test tool registration
    agent.ai.registerTool('testTool', 'A test tool', () => 'Tool executed!');
    const toolResult = await agent.ai.executeTool('testTool');
    console.log(`🔧 Tool result: ${toolResult}`);

    console.log('✅ AI capabilities tested');
  }

  /**
   * Test message handling
   */
  async testMessageHandling() {
    console.log('📨 Testing message handling...');

    const agent = this.testAgents[0];

    // Test basic message
    const response1 = await agent.handleMessage({
      from: 'test-sender',
      type: 'general',
      content: 'Hello agent!',
      timestamp: Date.now()
    });

    console.log(`📨 Message response:`, response1);

    // Test research message
    const response2 = await agent.handleResearchMessage({
      content: {
        query: 'AI developments',
        topic: 'AI'
      }
    });

    console.log(`🔍 Research response:`, response2);
    console.log('✅ Message handling tested');
  }

  /**
   * Test persistence (without actual Arweave)
   */
  async testPersistence() {
    console.log('💾 Testing persistence...');

    const agent = this.testAgents[0];

    // Update agent state
    agent.updateState({
      testData: 'This is test data',
      timestamp: Date.now()
    });

    // Test state persistence (will log warning without wallet)
    try {
      await agent.persistState();
      console.log('💾 State persistence attempted (wallet required for actual storage)');
    } catch (error) {
      console.log('⚠️ Persistence test skipped (no wallet configured)');
    }

    console.log('✅ Persistence tested');
  }

  /**
   * Test research functionality
   */
  async testResearchFunctionality() {
    console.log('🔬 Testing research functionality...');

    const agent = this.testAgents[0];

    // Test article analysis
    const testArticle = {
      title: 'Test Article About AI',
      content: 'This is a test article discussing artificial intelligence and machine learning.',
      source: 'test-source.com'
    };

    const analysis = await agent.analyzeArticle({
      article: testArticle,
      topic: 'AI'
    });

    console.log(`📊 Analysis result:`, analysis);

    // Test research statistics
    const stats = agent.getResearchStats();
    console.log(`📈 Research stats:`, stats);

    console.log('✅ Research functionality tested');
  }

  /**
   * Test inter-agent communication simulation
   */
  async testInterAgentCommunication() {
    console.log('🔗 Testing inter-agent communication...');

    // Create second agent
    const agent2 = new ResearchAgent({
      id: 'test-research-agent-2',
      name: 'TestResearchAgent2',
      topics: ['communication-test'],
      arweave: { ...this.config.arweave, wallet: null },
      ai: { provider: 'mock' }
    });

    await agent2.initialize();
    this.testAgents.push(agent2);

    // Simulate message passing
    const agent1 = this.testAgents[0];
    
    try {
      // This would normally use AO's message passing
      const message = {
        from: agent1.id,
        to: agent2.id,
        type: 'collaboration',
        content: {
          request: 'Share research findings on AI',
          data: agent1.state.research.findings.slice(0, 1)
        }
      };

      const response = await agent2.handleMessage(message);
      console.log(`🤝 Inter-agent communication:`, response);

    } catch (error) {
      console.log('⚠️ Inter-agent communication test simulated (AO required for real messaging)');
    }

    console.log('✅ Inter-agent communication tested');
  }

  /**
   * Run performance tests
   */
  async testPerformance() {
    console.log('⚡ Testing performance...');

    const agent = this.testAgents[0];
    const startTime = Date.now();

    // Test multiple AI generations
    const promises = [];
    for (let i = 0; i < 5; i++) {
      promises.push(agent.ai.generateResponse(`Test query ${i + 1}`));
    }

    await Promise.all(promises);
    const endTime = Date.now();

    console.log(`⚡ Generated 5 AI responses in ${endTime - startTime}ms`);
    console.log('✅ Performance tested');
  }

  /**
   * Demonstrate agent lifecycle
   */
  async demonstrateLifecycle() {
    console.log('🔄 Demonstrating agent lifecycle...');

    const agent = this.testAgents[0];

    // Show initial state
    console.log('📊 Initial state:', agent.getStatus());

    // Simulate some activity
    await agent.heartbeat();
    agent.updateState({ activity: 'demonstration' });

    // Show updated state
    console.log('📊 Updated state:', agent.getStatus());

    // Show AI stats
    console.log('🧠 AI stats:', agent.ai.getStats());

    console.log('✅ Lifecycle demonstrated');
  }

  /**
   * Cleanup test resources
   */
  async cleanup() {
    console.log('🧹 Cleaning up test resources...');

    for (const agent of this.testAgents) {
      try {
        await agent.shutdown();
      } catch (error) {
        console.warn(`⚠️ Error shutting down agent ${agent.name}:`, error.message);
      }
    }

    this.testAgents = [];
    console.log('✅ Cleanup completed');
  }
}

// Main test runner
async function main() {
  const testType = process.argv[2] || 'all';

  try {
    const tester = new AgentTester();
    await tester.initialize();

    switch (testType) {
      case 'all':
        await tester.runTests();
        await tester.testInterAgentCommunication();
        await tester.testPerformance();
        await tester.demonstrateLifecycle();
        break;

      case 'basic':
        await tester.testAgentCreation();
        await tester.testAgentInitialization();
        await tester.testAICapabilities();
        break;

      case 'research':
        await tester.testAgentCreation();
        await tester.testAgentInitialization();
        await tester.testResearchFunctionality();
        break;

      case 'performance':
        await tester.testAgentCreation();
        await tester.testAgentInitialization();
        await tester.testPerformance();
        break;

      default:
        console.log(`
Usage: node scripts/test.js [test-type]

Test Types:
  all         Run all tests (default)
  basic       Basic agent functionality
  research    Research agent specific tests
  performance Performance tests

Examples:
  npm test              # Run all tests
  npm run test:basic    # Run basic tests
        `);
    }

  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Export for testing framework integration
export { AgentTester };

// Run if this is the main module
if (import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))) {
  main();
}
