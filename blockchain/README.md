# MedVault Blockchain Module

This directory contains the smart contracts that form the decentralized integrity layer for MedVault.

## Contracts
- `MedicalRegistry.sol`: Immutable registry for storing SHA-256 hashes and IPFS CIDs of medical records.

## Setup
1. Run `npm install --save-dev hardhat @nomicfoundation/hardhat-toolbox ethers dotenv` in this directory when preparing to deploy.
2. Create `.env` with `PRIVATE_KEY` for deployment.
3. Run `npx hardhat compile`
4. Run `npx hardhat run scripts/deploy.ts --network sapphire_devnet`
