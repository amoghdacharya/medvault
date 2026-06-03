const mockMeta = {
  env: {
    VITE_WEB3AUTH_CLIENT_ID: 'YOUR_CLIENT_ID'
  }
};
globalThis.import = { meta: mockMeta };

import { Web3Auth } from '@web3auth/modal';
import { CHAIN_NAMESPACES, WEB3AUTH_NETWORK, IProvider } from '@web3auth/base';
import { EthereumPrivateKeyProvider } from '@web3auth/ethereum-provider';

console.log("Imports succeeded.");
