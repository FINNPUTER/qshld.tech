/* QSHIELD Vault networks. After the factory is deployed, its address and deploy block go here. */
window.QS_VAULT = {
  defaultChain: 46630,
  chains: {
    46630: {
      name: 'Robinhood Chain Testnet',
      short: 'Robinhood testnet',
      rpc: 'https://rpc.testnet.chain.robinhood.com',
      explorer: 'https://explorer.testnet.chain.robinhood.com',
      faucet: 'https://www.alchemy.com/faucets/robinhood-testnet',
      factory: '',
      fromBlock: 0
    },
    84532: {
      name: 'Base Sepolia',
      short: 'Base Sepolia',
      rpc: 'https://sepolia.base.org',
      explorer: 'https://base-sepolia.blockscout.com',
      faucet: 'https://www.alchemy.com/faucets/base-sepolia',
      factory: '',
      fromBlock: 0
    }
  }
};
