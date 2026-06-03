import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();

  console.log("======================================");
  console.log("DEPLOYING MEDICALREGISTRY CONTRACT");
  console.log("======================================");
  console.log(`Network Name: ${network.name}`);
  console.log(`Network ID: ${network.chainId}`);
  console.log(`Deployer Address: ${deployer.address}`);
  console.log(
    `Deployer Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH`,
  );
  console.log("======================================");

  const MedicalRegistry = await ethers.getContractFactory("MedicalRegistry");
  const registry = await MedicalRegistry.deploy();

  console.log("Waiting for deployment confirmation...");
  await registry.waitForDeployment();
  const address = await registry.getAddress();
  const version = await registry.CONTRACT_VERSION();

  console.log("======================================");
  console.log(`✅ MedicalRegistry deployed successfully!`);
  console.log(`📍 Contract Address: ${address}`);
  console.log(`🔄 Contract Version: ${version}`);
  console.log("======================================");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
