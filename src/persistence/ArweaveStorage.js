/**
 * ArweaveStorage - Permanent storage layer for AI agents
 * Handles state persistence and retrieval from Arweave
 */

import Arweave from 'arweave';

export default class ArweaveStorage {
  constructor(config = {}) {
    // Initialize Arweave instance
    this.arweave = Arweave.init({
      host: config.host || 'arweave.net',
      port: config.port || 443,
      protocol: config.protocol || 'https',
      timeout: config.timeout || 20000,
      logging: config.logging || false
    });

    // Configuration
    this.config = {
      dataPrefix: config.dataPrefix || 'ao-agent',
      tags: config.tags || {},
      wallet: config.wallet || null,
      ...config
    };

    console.log('🗄️ ArweaveStorage initialized');
  }

  /**
   * Save agent state to Arweave
   */
  async saveAgentState(agentId, state) {
    try {
      const dataToStore = {
        agentId,
        state,
        timestamp: Date.now(),
        version: '1.0.0'
      };

      const transaction = await this.createTransaction(
        JSON.stringify(dataToStore, null, 2),
        {
          'Content-Type': 'application/json',
          'App-Name': 'AO-AI-Agent',
          'App-Version': '1.0.0',
          'Agent-ID': agentId,
          'Data-Type': 'agent-state',
          'Timestamp': Date.now().toString(),
          ...this.config.tags
        }
      );

      if (this.config.wallet) {
        await this.arweave.transactions.sign(transaction, this.config.wallet);
        const response = await this.arweave.transactions.post(transaction);
        
        if (response.status === 200) {
          console.log(`💾 Agent state saved to Arweave: ${transaction.id}`);
          return transaction.id;
        } else {
          throw new Error(`Failed to post transaction: ${response.status}`);
        }
      } else {
        // For development/testing without wallet
        console.log('⚠️ No wallet configured - state would be saved with transaction:', transaction.id);
        return transaction.id;
      }

    } catch (error) {
      console.error('❌ Failed to save agent state to Arweave:', error);
      throw error;
    }
  }

  /**
   * Load agent state from Arweave
   */
  async loadAgentState(agentId) {
    try {
      // Query for the latest state transaction for this agent
      const query = {
        query: `
          query GetAgentState($agentId: String!) {
            transactions(
              tags: [
                { name: "Agent-ID", values: [$agentId] }
                { name: "Data-Type", values: ["agent-state"] }
              ]
              sort: HEIGHT_DESC
              first: 1
            ) {
              edges {
                node {
                  id
                  tags {
                    name
                    value
                  }
                }
              }
            }
          }
        `,
        variables: {
          agentId: agentId
        }
      };

      const response = await this.arweave.api.post('graphql', query);
      
      if (response.data.data.transactions.edges.length > 0) {
        const transactionId = response.data.data.transactions.edges[0].node.id;
        const data = await this.arweave.transactions.getData(transactionId, { decode: true, string: true });
        const parsedData = JSON.parse(data);
        
        console.log(`📁 Loaded agent state from Arweave: ${transactionId}`);
        return parsedData.state;
      } else {
        console.log(`ℹ️ No persisted state found for agent: ${agentId}`);
        return null;
      }

    } catch (error) {
      console.error('❌ Failed to load agent state from Arweave:', error);
      return null; // Gracefully handle missing state
    }
  }

  /**
   * Store arbitrary data with custom tags
   */
  async storeData(data, tags = {}) {
    try {
      const transaction = await this.createTransaction(
        typeof data === 'string' ? data : JSON.stringify(data),
        {
          'Content-Type': typeof data === 'string' ? 'text/plain' : 'application/json',
          'App-Name': 'AO-AI-Agent',
          'Timestamp': Date.now().toString(),
          ...this.config.tags,
          ...tags
        }
      );

      if (this.config.wallet) {
        await this.arweave.transactions.sign(transaction, this.config.wallet);
        const response = await this.arweave.transactions.post(transaction);
        
        if (response.status === 200) {
          console.log(`💾 Data stored to Arweave: ${transaction.id}`);
          return transaction.id;
        } else {
          throw new Error(`Failed to post transaction: ${response.status}`);
        }
      } else {
        console.log('⚠️ No wallet configured - data would be stored with transaction:', transaction.id);
        return transaction.id;
      }

    } catch (error) {
      console.error('❌ Failed to store data to Arweave:', error);
      throw error;
    }
  }

  /**
   * Retrieve data by transaction ID
   */
  async retrieveData(transactionId, decode = true) {
    try {
      const data = await this.arweave.transactions.getData(transactionId, { 
        decode: decode, 
        string: decode 
      });
      
      console.log(`📥 Retrieved data from Arweave: ${transactionId}`);
      return data;

    } catch (error) {
      console.error(`❌ Failed to retrieve data from Arweave (${transactionId}):`, error);
      throw error;
    }
  }

  /**
   * Query transactions by tags
   */
  async queryTransactions(tags, limit = 10) {
    try {
      const tagQueries = Object.entries(tags).map(([name, values]) => ({
        name,
        values: Array.isArray(values) ? values : [values]
      }));

      const query = {
        query: `
          query QueryTransactions($tags: [TagFilter!]!, $limit: Int!) {
            transactions(
              tags: $tags
              sort: HEIGHT_DESC
              first: $limit
            ) {
              edges {
                node {
                  id
                  owner {
                    address
                  }
                  tags {
                    name
                    value
                  }
                  block {
                    height
                    timestamp
                  }
                }
              }
            }
          }
        `,
        variables: {
          tags: tagQueries,
          limit: limit
        }
      };

      const response = await this.arweave.api.post('graphql', query);
      return response.data.data.transactions.edges;

    } catch (error) {
      console.error('❌ Failed to query transactions:', error);
      throw error;
    }
  }

  /**
   * Create a transaction with data and tags
   */
  async createTransaction(data, tags = {}) {
    const transaction = await this.arweave.createTransaction({ data });
    
    // Add tags
    Object.entries(tags).forEach(([key, value]) => {
      transaction.addTag(key, value);
    });

    return transaction;
  }

  /**
   * Get wallet balance
   */
  async getWalletBalance(address = null) {
    try {
      if (!address && this.config.wallet) {
        address = await this.arweave.wallets.jwkToAddress(this.config.wallet);
      }
      
      if (!address) {
        throw new Error('No address provided and no wallet configured');
      }

      const balance = await this.arweave.wallets.getBalance(address);
      const arBalance = this.arweave.ar.winstonToAr(balance);
      
      console.log(`💰 Wallet balance: ${arBalance} AR`);
      return arBalance;

    } catch (error) {
      console.error('❌ Failed to get wallet balance:', error);
      throw error;
    }
  }

  /**
   * Generate a new wallet
   */
  async generateWallet() {
    try {
      const wallet = await this.arweave.wallets.generate();
      const address = await this.arweave.wallets.jwkToAddress(wallet);
      
      console.log(`🔑 Generated new wallet: ${address}`);
      return { wallet, address };

    } catch (error) {
      console.error('❌ Failed to generate wallet:', error);
      throw error;
    }
  }

  /**
   * Set wallet for transactions
   */
  setWallet(wallet) {
    this.config.wallet = wallet;
    console.log('🔑 Wallet configured for ArweaveStorage');
  }
}
