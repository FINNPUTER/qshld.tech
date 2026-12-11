/* QSHIELD Wallet settings.
   nets:      the QSHIELD API for each network. It also runs the gas server. An empty mainnet entry hides the network switch.
   maxFeeWei: the highest network fee per action this page will ever sign (0.002 ETH). A server asking for more is refused.
   factory:   the wallet factory on that network. Once it is written here, the page refuses any other factory
              and works out wallet addresses on its own. Mainnet only runs with a factory written here.
   swap:      the QSHIELD swap contract on testnet. Same rule.
   maxValueWei:  mainnet beta cap, the most ETH one action may move (0.05 ETH).
   tokens:       tokens added to every mainnet wallet's list, so they can be swapped right away.
   relayTargets: Relay contracts a mainnet swap may call. Empty means: any contract, still limited to the amount you swap. */
window.QS_WALLET = {
  nets: {
    test: 'https://qshld-api-production.up.railway.app',
    main: 'https://qshld-api-mainnet-production.up.railway.app'
  },
  maxFeeWei: '2000000000000000',
  chains: {
    46630: { name: 'Robinhood Chain Testnet', explorer: 'https://explorer.testnet.chain.robinhood.com', faucet: 'https://faucet.testnet.chain.robinhood.com', factory: '0xE058aDEC6580653dBF3A9a72C8D331D3fd79225A', swap: '0xDE2D7430245215618E7602aba45D0c9E8461Ba53' },
    4663: { name: 'Robinhood Chain', mainnet: true, explorer: 'https://robinhoodchain.blockscout.com', faucet: '', factory: '0xc73c18094c0f6245dA29089Ac176422BDE3C7AD4', swap: '',
      maxValueWei: '50000000000000000',
      tokens: ['0x48bd953802347a32121e670053b81a7bf2471111'],
      relayTargets: [] },
    84532: { name: 'Base Sepolia', explorer: 'https://base-sepolia.blockscout.com', faucet: 'https://www.alchemy.com/faucets/base-sepolia', factory: '', swap: '' }
  }
};
// Picks the network: ?net=main or ?net=test in the address, else the last choice on this device, else testnet.
(function () {
  var c = window.QS_WALLET, q = null, n = 'test';
  try { q = new URLSearchParams(location.search).get('net'); } catch (e) {}
  if (q === 'main' || q === 'test') n = q;
  else { try { var s = localStorage.getItem('qs-net'); if (s === 'main' || s === 'test') n = s; } catch (e) {} }
  if (n === 'main' && !c.nets.main) n = 'test';
  if (q === 'main' || q === 'test') { try { localStorage.setItem('qs-net', n); } catch (e) {} }
  c.net = n; c.api = c.nets[n];
})();
