/* QSHIELD Wallet settings.
   api:       the QSHIELD API on Railway. It also runs the gas server.
   maxFeeWei: the highest network fee per action this page will ever sign (0.002 ETH). A server asking for more is refused.
   factory:   the wallet factory on that network. Once it is written here, the page refuses any other factory
              and works out wallet addresses on its own. Empty means: use what the server reports (testnet start only).
   swap:      the QSHIELD swap contract on that network. Same rule. */
window.QS_WALLET = {
  api: 'https://qshld-api-production.up.railway.app',
  maxFeeWei: '2000000000000000',
  chains: {
    46630: { name: 'Robinhood Chain Testnet', explorer: 'https://explorer.testnet.chain.robinhood.com', faucet: 'https://faucet.testnet.chain.robinhood.com', factory: '0xE058aDEC6580653dBF3A9a72C8D331D3fd79225A', swap: '0xDE2D7430245215618E7602aba45D0c9E8461Ba53' },
    84532: { name: 'Base Sepolia', explorer: 'https://base-sepolia.blockscout.com', faucet: 'https://www.alchemy.com/faucets/base-sepolia', factory: '', swap: '' }
  }
};
