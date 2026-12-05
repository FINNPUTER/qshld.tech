/* QSHIELD Wallet settings.
   api:     the QSHIELD API on Railway. It also runs the gas server.
   factory: leave empty to use the factory the API reports. Put the address here to pin it. */
window.QS_WALLET = {
  api: 'https://qshld-api-production.up.railway.app',
  factory: '',
  chains: {
    46630: { name: 'Robinhood Chain Testnet', explorer: 'https://explorer.testnet.chain.robinhood.com', faucet: 'https://www.alchemy.com/faucets/robinhood-testnet' },
    84532: { name: 'Base Sepolia', explorer: 'https://base-sepolia.blockscout.com', faucet: 'https://www.alchemy.com/faucets/base-sepolia' }
  }
};
