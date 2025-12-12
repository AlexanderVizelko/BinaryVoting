import type { DeployFunction } from "hardhat-deploy/types";
import type { HardhatRuntimeEnvironment } from "hardhat/types";

const deployBinaryVoting: DeployFunction = async function (
  hre: HardhatRuntimeEnvironment,
) {
  const { deployments, getNamedAccounts } = hre;
  const { deploy, log } = deployments;

  const { deployer } = await getNamedAccounts();

  log("----------------------------------------------------");
  log("Deploying BinaryVoting and waiting for confirmations...");

  await deploy("BinaryVoting", {
    from: deployer,
    args: [],         
    log: true,
    autoMine: true,    
  });

  log("BinaryVoting deployed!");
  log("----------------------------------------------------");
};

export default deployBinaryVoting;
deployBinaryVoting.tags = ["BinaryVoting"];