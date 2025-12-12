// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract BinaryVoting {
    enum VoteOption {
        None,
        For,
        Against
    }

    struct Voter {
        uint256 round;     
        bool hasVoted;     
        VoteOption choice; 
        uint256 timestamp; 
    }

    address public owner;

    string public currentQuestion;
    bool public votingOpen;
    uint256 public votingRound;

    uint256 public totalFor;
    uint256 public totalAgainst;

    mapping(address => Voter) private voters;

    event VotingStarted(
        uint256 indexed round,
        string question,
        address indexed startedBy
    );
    event VotingEnded(uint256 indexed round, address indexed endedBy);
    event VoteCast(
        uint256 indexed round,
        address indexed voter,
        VoteOption choice,
        uint256 timestamp
    );

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier whenVotingOpen() {
        require(votingOpen, "Voting is closed");
        _;
    }

    constructor() {
        owner = msg.sender;
        votingOpen = false;
        votingRound = 0;
        currentQuestion = "";
    }

    function startVoting(string calldata question) external onlyOwner {
        require(!votingOpen, "Voting already open");
        require(bytes(question).length > 0, "Question must not be empty");

        votingRound += 1;
        currentQuestion = question;
        votingOpen = true;

        totalFor = 0;
        totalAgainst = 0;

        emit VotingStarted(votingRound, question, msg.sender);
    }

    function endVoting() external onlyOwner {
        require(votingOpen, "Voting already closed");
        votingOpen = false;

        emit VotingEnded(votingRound, msg.sender);
    }

    function vote(VoteOption choice) external whenVotingOpen {
        require(
            choice == VoteOption.For || choice == VoteOption.Against,
            "Invalid choice"
        );

        Voter storage voter = voters[msg.sender];

        if (voter.round == votingRound && voter.hasVoted) {
            revert("Already voted in this round");
        }

        voter.round = votingRound;
        voter.hasVoted = true;
        voter.choice = choice;
        voter.timestamp = block.timestamp;

        if (choice == VoteOption.For) {
            totalFor += 1;
        } else if (choice == VoteOption.Against) {
            totalAgainst += 1;
        }

        emit VoteCast(votingRound, msg.sender, choice, block.timestamp);
    }

    function getResults()
        external
        view
        returns (
            string memory question,
            uint256 forVotes,
            uint256 againstVotes,
            bool isOpen,
            uint256 round
        )
    {
        return (
            currentQuestion,
            totalFor,
            totalAgainst,
            votingOpen,
            votingRound
        );
    }

    function getVoter(address account)
        external
        view
        returns (
            bool hasVoted,
            VoteOption choice,
            uint256 timestamp,
            uint256 round
        )
    {
        Voter storage voter = voters[account];

        if (voter.round != votingRound || !voter.hasVoted) {
            return (false, VoteOption.None, 0, votingRound);
        }

        return (true, voter.choice, voter.timestamp, voter.round);
    }
}