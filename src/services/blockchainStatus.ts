// // Feature flag for blockchain integration
// export const ENABLE_BLOCKCHAIN = true;

// // Contract address once deployed
// export const MEDICAL_REGISTRY_ADDRESS: string ="0x71C80a1820Ec08232fa377179B0fD21B552F4fe0";
// export const isBlockchainEnabled = (): boolean => {
//   return ENABLE_BLOCKCHAIN;
// };

// export const isContractConfigured = (): boolean => {
//   return ENABLE_BLOCKCHAIN && MEDICAL_REGISTRY_ADDRESS !== "";
// };

// export const isWalletReady = (provider: any): boolean => {
//   return provider !== null && provider !== undefined;
// };

// Feature flag for blockchain integration
export const ENABLE_BLOCKCHAIN = true;

// Latest deployed contract
export const MEDICAL_REGISTRY_ADDRESS: string =
  "0x7aDa46B2ccc64a365318940E35f293F1aC91de15";

export const isBlockchainEnabled = (): boolean => {
  return ENABLE_BLOCKCHAIN;
};

export const isContractConfigured = (): boolean => {
  return ENABLE_BLOCKCHAIN && MEDICAL_REGISTRY_ADDRESS !== "";
};

export const isWalletReady = (provider: any): boolean => {
  return provider !== null && provider !== undefined;
};