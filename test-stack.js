import { JSDOM } from 'jsdom';
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>', {
  url: "http://localhost/"
});
global.window = dom.window;
global.document = dom.window.document;
Object.defineProperty(global, 'navigator', { value: dom.window.navigator, configurable: true });
global.self = global.window;
global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
global.sessionStorage = global.localStorage;

import { Web3Auth } from '@web3auth/modal';
import { EthereumPrivateKeyProvider } from '@web3auth/ethereum-provider';
import { CHAIN_NAMESPACES, WEB3AUTH_NETWORK } from '@web3auth/base';

console.log("imported Web3Auth");

try {
  const chainConfig = {
    chainNamespace: CHAIN_NAMESPACES.EIP155,
    chainId: "0x1",
    rpcTarget: "https://rpc.ankr.com/eth",
    displayName: "Ethereum Mainnet",
    blockExplorer: "https://etherscan.io",
    ticker: "ETH",
    tickerName: "Ethereum",
  };

  const privateKeyProvider = new EthereumPrivateKeyProvider({ config: { chainConfig } });
  
  const web3auth = new Web3Auth({
      clientId: "mock_client_id",
      web3AuthNetwork: WEB3AUTH_NETWORK.TESTNET,
      privateKeyProvider,
  });

  web3auth.initModal().then(() => {
    console.log("initModal complete");
  }).catch(e => {
    console.error("initModal ERROR", e, e?.stack);
  });
} catch(e) {
  console.error("sync error:", e, e?.stack);
}
