import { expect } from "chai";
import { deployments, ethers } from "hardhat";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

enum VoteOption {
  None,
  For,
  Against,
}

describe("BinaryVoting (multi-round)", () => {
  async function deployBinaryVotingFixture() {
    await deployments.fixture(["BinaryVoting"]);

    const { deployer } = await ethers.getNamedSigners();
    const [_, voter1, voter2, nonOwner] = await ethers.getSigners();

    const binaryVoting = (await ethers.getContract(
      "BinaryVoting",
      deployer,
    )) as any;

    return {
      binaryVoting,
      deployer,
      voter1,
      voter2,
      nonOwner,
    };
  }

  describe("Deployment", () => {
    it("должен корректно инициализировать owner и начальное состояние", async () => {
      const { binaryVoting, deployer } = await deployBinaryVotingFixture();

      const owner = await binaryVoting.owner();
      const currentQuestion = await binaryVoting.currentQuestion();
      const votingOpen = await binaryVoting.votingOpen();
      const totalFor = await binaryVoting.totalFor();
      const totalAgainst = await binaryVoting.totalAgainst();
      const votingRound = await binaryVoting.votingRound();

      expect(owner).to.equal(deployer.address);
      expect(currentQuestion).to.equal("");
      expect(votingOpen).to.equal(false);
      expect(totalFor).to.equal(0n);
      expect(totalAgainst).to.equal(0n);
      expect(votingRound).to.equal(0n);
    });
  });

  describe("Administration (start/end voting)", () => {
    it("owner может запустить новый раунд голосования с вопросом", async () => {
      const { binaryVoting, deployer } = await deployBinaryVotingFixture();

      const question =
        "Поддерживаете ли вы внедрение новой системы голосования?";

      await expect(
        binaryVoting.connect(deployer).startVoting(question),
      )
        .to.emit(binaryVoting, "VotingStarted")
        .withArgs(anyValue, question, deployer.address);

      const results = await binaryVoting.getResults();
      expect(results[0]).to.equal(question); 
      expect(results[3]).to.equal(true); 
      expect(results[4]).to.equal(1n); 
    });

    it("non-owner не может запускать или завершать голосование", async () => {
      const { binaryVoting, nonOwner } = await deployBinaryVotingFixture();

      await expect(
        binaryVoting.connect(nonOwner).startVoting("Test question"),
      ).to.be.revertedWith("Only owner");

      await expect(binaryVoting.connect(nonOwner).endVoting()).to.be.revertedWith(
        "Only owner",
      );
    });

    it("нельзя запустить голосование, если оно уже открыто, и закрыть, если уже закрыто", async () => {
      const { binaryVoting, deployer } = await deployBinaryVotingFixture();

      await binaryVoting.connect(deployer).startVoting("Question 1");

      await expect(
        binaryVoting.connect(deployer).startVoting("Question 2"),
      ).to.be.revertedWith("Voting already open");

      await binaryVoting.connect(deployer).endVoting();

      await expect(binaryVoting.connect(deployer).endVoting()).to.be.revertedWith(
        "Voting already closed",
      );
    });

    it("нельзя запустить голосование с пустым вопросом", async () => {
      const { binaryVoting, deployer } = await deployBinaryVotingFixture();

      await expect(
        binaryVoting.connect(deployer).startVoting(""),
      ).to.be.revertedWith("Question must not be empty");
    });
  });

  describe("Voting (в пределах одного раунда)", () => {
    it("пользователь может проголосовать 'За', данные и счётчики обновляются, событие генерируется", async () => {
      const { binaryVoting, deployer, voter1 } = await deployBinaryVotingFixture();

      await binaryVoting.connect(deployer).startVoting("Test question");

      await expect(
        binaryVoting.connect(voter1).vote(VoteOption.For),
      )
        .to.emit(binaryVoting, "VoteCast")
        .withArgs(
          1n, 
          voter1.address,
          VoteOption.For,
          anyValue, 
        );

      const results = await binaryVoting.getResults();
      const [question, forVotes, againstVotes, isOpen, round] = results;

      expect(question).to.equal("Test question");
      expect(forVotes).to.equal(1n);
      expect(againstVotes).to.equal(0n);
      expect(isOpen).to.equal(true);
      expect(round).to.equal(1n);

      const voterInfo = await binaryVoting.getVoter(voter1.address);
      expect(voterInfo[0]).to.equal(true); 
      expect(voterInfo[1]).to.equal(VoteOption.For); 
      expect(voterInfo[2]).to.be.gt(0n); 
      expect(voterInfo[3]).to.equal(1n); 
    });

    it("нельзя голосовать при закрытом голосовании", async () => {
      const { binaryVoting, voter1 } = await deployBinaryVotingFixture();

      await expect(
        binaryVoting.connect(voter1).vote(VoteOption.For),
      ).to.be.revertedWith("Voting is closed");
    });

    it("нельзя проголосовать два раза в одном раунде", async () => {
      const { binaryVoting, deployer, voter1 } = await deployBinaryVotingFixture();

      await binaryVoting.connect(deployer).startVoting("Test question");

      await binaryVoting.connect(voter1).vote(VoteOption.For);

      await expect(
        binaryVoting.connect(voter1).vote(VoteOption.Against),
      ).to.be.revertedWith("Already voted in this round");
    });

    it("нельзя передать некорректный вариант выбора", async () => {
      const { binaryVoting, deployer, voter1 } = await deployBinaryVotingFixture();

      await binaryVoting.connect(deployer).startVoting("Test question");

      await expect(
        binaryVoting.connect(voter1).vote(VoteOption.None),
      ).to.be.revertedWith("Invalid choice");
    });
  });

  describe("Многократные раунды", () => {
    it("один и тот же адрес может голосовать по одному разу в каждом раунде", async () => {
      const { binaryVoting, deployer, voter1 } = await deployBinaryVotingFixture();

      await binaryVoting.connect(deployer).startVoting("Question 1");
      await binaryVoting.connect(voter1).vote(VoteOption.For);
      await binaryVoting.connect(deployer).endVoting();

      await binaryVoting.connect(deployer).startVoting("Question 2");
      await binaryVoting.connect(voter1).vote(VoteOption.Against);

      const results = await binaryVoting.getResults();
      expect(results[0]).to.equal("Question 2"); 
      expect(results[1]).to.equal(0n); 
      expect(results[2]).to.equal(1n); 
      expect(results[4]).to.equal(2n); 

      const voterInfo = await binaryVoting.getVoter(voter1.address);
      expect(voterInfo[0]).to.equal(true);
      expect(voterInfo[1]).to.equal(VoteOption.Against);
      expect(voterInfo[3]).to.equal(2n);
    });

    it("getVoter показывает 'не голосовал', если адрес голосовал только в предыдущем раунде", async () => {
      const { binaryVoting, deployer, voter1 } = await deployBinaryVotingFixture();

      await binaryVoting.connect(deployer).startVoting("Question 1");
      await binaryVoting.connect(voter1).vote(VoteOption.For);
      await binaryVoting.connect(deployer).endVoting();

      await binaryVoting.connect(deployer).startVoting("Question 2");

      const voterInfo = await binaryVoting.getVoter(voter1.address);
      expect(voterInfo[0]).to.equal(false); 
      expect(voterInfo[1]).to.equal(VoteOption.None);
      expect(voterInfo[2]).to.equal(0n);
      expect(voterInfo[3]).to.equal(2n); 
    });
  });
});