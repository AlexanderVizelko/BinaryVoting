"use client";

import { useAccount } from "wagmi";
import { useState } from "react";
import {
  useScaffoldReadContract,
  useScaffoldWriteContract,
} from "~~/hooks/scaffold-eth";

const VOTE_FOR = 1n; 
const VOTE_AGAINST = 2n; 

type TxStatus = "idle" | "pending" | "success" | "error";

const VOTE_LABELS: Record<number, string> = {
  0: "Вы ещё не голосовали в этом раунде",
  1: "Вы проголосовали: ЗА",
  2: "Вы проголосовали: ПРОТИВ",
};

export default function VotingVotePage() {
  const { address } = useAccount();

  const {
    data: rawResults,
    isLoading: isResultsLoading,
  } = useScaffoldReadContract({
    contractName: "BinaryVoting",
    functionName: "getResults",
  });

  const voterReadConfig: any = {
    contractName: "BinaryVoting",
    functionName: "getVoter",
  };

  if (address) {
    voterReadConfig.args = [address] as readonly [string | undefined];
  }

  const {
    data: rawVoterInfo,
    isLoading: isVoterLoading,
  } = useScaffoldReadContract(voterReadConfig);

  const [txStatus, setTxStatus] = useState<TxStatus>("idle");
  const [txMessage, setTxMessage] = useState<string | null>(null);

  const { writeContractAsync, isMining } = useScaffoldWriteContract(
    "BinaryVoting",
  );

  const isLoading = isResultsLoading || (address && isVoterLoading) || isMining;

  const results = rawResults as any;
  const voterInfo = rawVoterInfo as any;

  const question = (results?.[0] as string | undefined) ?? "";
  const forVotes = (results?.[1] as bigint | undefined) ?? 0n;
  const againstVotes = (results?.[2] as bigint | undefined) ?? 0n;
  const isOpen = (results?.[3] as boolean | undefined) ?? false;
  const round = (results?.[4] as bigint | undefined) ?? 0n;

  const hasVoted = (voterInfo?.[0] as boolean | undefined) ?? false;
  const rawChoice = (voterInfo?.[1] as bigint | undefined) ?? 0n;
  const timestamp = (voterInfo?.[2] as bigint | undefined) ?? 0n;
  const voterRound = (voterInfo?.[3] as bigint | undefined) ?? 0n;

  const choiceIndex = Number(rawChoice ?? 0n);
  const voterStatusText = VOTE_LABELS[choiceIndex] ?? "Статус не определён";

  const setPending = (msg: string) => {
    setTxStatus("pending");
    setTxMessage(msg);
  };

  const setSuccess = (msg: string) => {
    setTxStatus("success");
    setTxMessage(msg);
  };

  const setError = (e: unknown, fallback: string) => {
    const err = e as any;
    const msg = err?.shortMessage ?? err?.message ?? fallback;
    setTxStatus("error");
    setTxMessage(msg);
  };

  const handleVote = async (choice: bigint) => {
    if (!address) {
      setTxStatus("error");
      setTxMessage("Подключите кошелёк, чтобы проголосовать.");
      return;
    }
    if (!isOpen) {
      setTxStatus("error");
      setTxMessage("Голосование сейчас закрыто.");
      return;
    }
    if (hasVoted && voterRound === round) {
      setTxStatus("error");
      setTxMessage("Вы уже голосовали в этом раунде.");
      return;
    }

    try {
      setPending("Отправка транзакции голосования...");
      const writer = writeContractAsync as any;
      const tx = await writer({
        functionName: "vote",
        args: [choice] as any,
      });
      if (tx && typeof (tx as any).wait === "function") {
        await (tx as any).wait();
      }
      setSuccess("Голос успешно отправлен.");
    } catch (e) {
      setError(e, "Ошибка при отправке голоса.");
    }
  };

  const isAnyTxPending = txStatus === "pending" || isMining;

  return (
    <div className="flex flex-col gap-6 p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-semibold">Голосование «За / Против»</h1>

      <div className="rounded-2xl border border-gray-700 p-4 bg-[#050816] shadow">
        <h2 className="text-lg font-medium mb-1">Текущий вопрос</h2>
        {isResultsLoading ? (
          <p className="text-gray-400">Загрузка вопроса...</p>
        ) : question ? (
          <>
            <p className="text-gray-200">{question}</p>
            <p className="mt-2 text-sm text-gray-400">
              Номер раунда:{" "}
              <span className="font-mono">{round.toString()}</span>
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Статус голосования:{" "}
              <span className={isOpen ? "text-green-400" : "text-red-400"}>
                {isOpen ? "открыто" : "закрыто"}
              </span>
            </p>
          </>
        ) : (
          <p className="text-gray-400">
            Активного голосования нет. Обратитесь к администратору.
          </p>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-gray-700 p-4 bg-[#050816] shadow">
          <h3 className="text-lg font-medium mb-2">Результаты</h3>
          {isResultsLoading ? (
            <p className="text-gray-400">Загрузка результатов...</p>
          ) : (
            <>
              <p className="mb-1">Голосов «ЗА»: {forVotes.toString()}</p>
              <p className="mb-1">Голосов «ПРОТИВ»: {againstVotes.toString()}</p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-gray-700 p-4 bg-[#050816] shadow">
          <h3 className="text-lg font-medium mb-2">Ваш статус</h3>
          {!address && (
            <p className="text-gray-400">
              Подключите кошелёк, чтобы увидеть статус вашего голосования.
            </p>
          )}
          {address && (isLoading ? (
            <p className="text-gray-400">Загрузка информации о вашем голосе...</p>
          ) : (
            <>
              <p className="mb-1 break-all text-xs text-gray-400">
                Ваш адрес: {address}
              </p>
              <p className="mt-2">{voterStatusText}</p>
              {hasVoted && voterRound === round && timestamp > 0n && (
                <p className="mt-1 text-xs text-gray-500">
                  Время голосования (unix): {timestamp.toString()}
                </p>
              )}
            </>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-700 p-4 bg-[#050816] shadow flex flex-col gap-3">
        <h2 className="text-lg font-medium">Отправка голоса</h2>

        {!address && (
          <p className="text-gray-400">
            Подключите кошелёк в правом верхнем углу, чтобы проголосовать.
          </p>
        )}

        {address && !question && (
          <p className="text-gray-400">
            В данный момент активного голосования нет.
          </p>
        )}

        {address && question && hasVoted && voterRound === round && (
          <p className="text-gray-400">
            Вы уже проголосовали в текущем раунде. Повторное голосование
            недоступно.
          </p>
        )}

        {address && question && (!hasVoted || voterRound !== round) && (
          <>
            <p className="text-gray-300">
              Выберите вариант и отправьте голос (один раз на раунд):
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => handleVote(VOTE_FOR)}
                disabled={!isOpen || isAnyTxPending}
                className="px-4 py-2 rounded-xl border border-green-500 hover:bg-green-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Голосовать ЗА
              </button>
              <button
                onClick={() => handleVote(VOTE_AGAINST)}
                disabled={!isOpen || isAnyTxPending}
                className="px-4 py-2 rounded-xl border border-red-500 hover:bg-red-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Голосовать ПРОТИВ
              </button>
            </div>
            {!isOpen && (
              <p className="text-sm text-red-400">
                Сейчас голосование закрыто. Дождитесь запуска нового раунда.
              </p>
            )}
          </>
        )}

        {txStatus !== "idle" && txMessage && (
          <div
            className={`mt-3 text-sm ${
              txStatus === "success"
                ? "text-green-400"
                : txStatus === "error"
                ? "text-red-400"
                : "text-yellow-400"
            }`}
          >
            {txMessage}
          </div>
        )}
      </div>
    </div>
  );
}