/**
 * Configuration management for AO AI Agents
 * Loads and validates configuration from various sources
 */

import { readFile } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

/**
 * Default configuration
 */
const defaultConfig = {
  // Arweave configuration
  arweave: {
    host: 'arweave.net',
    port: 443,
    protocol: 'https',
    timeout: 20000,
    logging: false,
    wallet: null // Path to wallet file or wallet object
  },

  // AO configuration
  ao: {
    mu: null, // Message Unit URL
    cu: null, // Compute Unit URL
    su: null  // Scheduler Unit URL
  },

  // Agent configurations
  agents: {
    // Research agents
    research: {
      enabled: true,
      instances: 1,
      topics: ['AI', 'blockchain', 'decentralization', 'machine learning'],
      interval: 3600000, // 1 hour
      ai: {
        provider: 'mock',
        model: 'llama3',
        temperature: 0.7,
        maxTokens: 1000
      },
      agentConfig: {
        heartbeatInterval: 30000,
        persistInterval: 300000,
        maxMemory: 1000000
      }
    },

    // Trading agents (placeholder for future implementation)
    trading: {
      enabled: false,
      instances: 0,
      pairs: ['AR/USD', 'BTC/USD'],
      strategy: 'conservative',
      ai: {
        provider: 'mock',
        model: 'llama3'
      }
    },

    // Content curation agents (placeholder)
    curation: {
      enabled: false,
      instances: 0,
      sources: ['twitter', 'reddit', 'news'],
      ai: {
        provider: 'mock',
        model: 'llama3'
      }
    }
  },

  // System configuration
  system: {
    logLevel: 'info',
    monitoring: {
      enabled: true,
      healthCheckInterval: 60000,
      statsInterval: 300000
    },
    storage: {
      persistInterval: 300000,
      maxStateSize: 1000000
    }
  }
};

/**
 * Load configuration from file
 */
async function loadConfigFile(configPath) {
  try {
    if (!existsSync(configPath)) {
      console.log(`⚠️ Config file not found: ${configPath}, using defaults`);
      return {};
    }

    const configData = await readFile(configPath, 'utf8');
    const config = JSON.parse(configData);
    
    console.log(`📋 Loaded configuration from: ${configPath}`);
    return config;

  } catch (error) {
    console.error(`❌ Failed to load config file ${configPath}:`, error);
    return {};
  }
}

/**
 * Load environment variables
 */
function loadEnvironmentConfig() {
  const envConfig = {};

  // Arweave configuration from environment
  if (process.env.ARWEAVE_HOST) {
    envConfig.arweave = {
      host: process.env.ARWEAVE_HOST,
      port: parseInt(process.env.ARWEAVE_PORT) || 443,
      protocol: process.env.ARWEAVE_PROTOCOL || 'https'
    };
  }

  if (process.env.ARWEAVE_WALLET_PATH) {
    if (!envConfig.arweave) envConfig.arweave = {};
    envConfig.arweave.walletPath = process.env.ARWEAVE_WALLET_PATH;
  }

  // AO configuration from environment
  if (process.env.AO_MU_URL || process.env.AO_CU_URL || process.env.AO_SU_URL) {
    envConfig.ao = {
      mu: process.env.AO_MU_URL,
      cu: process.env.AO_CU_URL,
      su: process.env.AO_SU_URL
    };
  }

  // Research agent configuration
  if (process.env.RESEARCH_TOPICS) {
    envConfig.agents = {
      research: {
        topics: process.env.RESEARCH_TOPICS.split(',').map(t => t.trim())
      }
    };
  }

  if (process.env.RESEARCH_INTERVAL) {
    if (!envConfig.agents) envConfig.agents = {};
    if (!envConfig.agents.research) envConfig.agents.research = {};
    envConfig.agents.research.interval = parseInt(process.env.RESEARCH_INTERVAL);
  }

  // AI configuration
  if (process.env.AI_PROVIDER) {
    if (!envConfig.agents) envConfig.agents = {};
    const aiConfig = {
      provider: process.env.AI_PROVIDER,
      model: process.env.AI_MODEL || 'llama3',
      apiKey: process.env.AI_API_KEY
    };

    if (envConfig.agents.research) {
      envConfig.agents.research.ai = aiConfig;
    } else {
      envConfig.agents.research = { ai: aiConfig };
    }
  }

  return envConfig;
}

/**
 * Load wallet from file
 */
async function loadWallet(walletPath) {
  try {
    if (!walletPath || !existsSync(walletPath)) {
      return null;
    }

    const walletData = await readFile(walletPath, 'utf8');
    const wallet = JSON.parse(walletData);
    
    console.log(`🔑 Loaded Arweave wallet from: ${walletPath}`);
    return wallet;

  } catch (error) {
    console.error(`❌ Failed to load wallet from ${walletPath}:`, error);
    return null;
  }
}

/**
 * Merge configuration objects deeply
 */
function mergeConfig(target, source) {
  for (const key in source) {
    if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
      if (!target[key]) target[key] = {};
      mergeConfig(target[key], source[key]);
    } else {
      target[key] = source[key];
    }
  }
  return target;
}

/**
 * Validate configuration
 */
function validateConfig(config) {
  const errors = [];

  // Validate required fields
  if (!config.agents || Object.keys(config.agents).length === 0) {
    errors.push('No agents configured');
  }

  // Validate research agent config
  if (config.agents.research?.enabled) {
    if (!config.agents.research.topics || config.agents.research.topics.length === 0) {
      errors.push('Research agent enabled but no topics configured');
    }
  }

  // Validate intervals
  if (config.agents.research?.interval && config.agents.research.interval < 60000) {
    errors.push('Research interval too short (minimum 1 minute)');
  }

  if (errors.length > 0) {
    throw new Error(`Configuration validation failed:\n${errors.join('\n')}`);
  }

  console.log('✅ Configuration validated successfully');
}

/**
 * Main configuration loader
 */
export async function loadConfig() {
  try {
    console.log('📋 Loading configuration...');

    // Start with default configuration
    let config = JSON.parse(JSON.stringify(defaultConfig));

    // Load from config file
    const configPaths = [
      'config/config.json',
      'config.json',
      path.join(process.cwd(), 'config', 'config.json')
    ];

    for (const configPath of configPaths) {
      const fileConfig = await loadConfigFile(configPath);
      if (Object.keys(fileConfig).length > 0) {
        config = mergeConfig(config, fileConfig);
        break;
      }
    }

    // Override with environment variables
    const envConfig = loadEnvironmentConfig();
    config = mergeConfig(config, envConfig);

    // Load wallet if specified
    if (config.arweave.walletPath) {
      config.arweave.wallet = await loadWallet(config.arweave.walletPath);
    }

    // Validate configuration
    validateConfig(config);

    console.log('✅ Configuration loaded successfully');
    console.log(`🔬 Research agents: ${config.agents.research.enabled ? config.agents.research.instances : 0}`);
    console.log(`📚 Research topics: ${config.agents.research.topics.join(', ')}`);

    return config;

  } catch (error) {
    console.error('❌ Failed to load configuration:', error);
    throw error;
  }
}

/**
 * Create default configuration file
 */
export async function createDefaultConfig(outputPath = 'config/config.json') {
  try {
    const { writeFile, mkdir } = await import('fs/promises');
    
    // Ensure directory exists
    const dir = path.dirname(outputPath);
    if (!existsSync(dir)) {
      await mkdir(dir, { recursive: true });
    }

    // Write default config
    await writeFile(outputPath, JSON.stringify(defaultConfig, null, 2));
    console.log(`✅ Created default configuration file: ${outputPath}`);

  } catch (error) {
    console.error(`❌ Failed to create config file:`, error);
    throw error;
  }
}
