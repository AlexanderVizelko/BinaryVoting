"use client";

import { useAccount } from "wagmi";
import { useState } from "react";
import {
  useScaffoldReadContract,
  useScaffoldWriteContract,
} from "~~/hooks/scaffold-eth";

type TxStatus = "idle" | "pending" | "success" | "error";

export default function VotingAdminPage() {
  const { address } = useAccount();

  const { data: rawResults } = useScaffoldReadContract({
    contractName: "BinaryVoting",
    functionName: "getResults",
  });

  const { data: owner } = useScaffoldReadContract({
    contractName: "BinaryVoting",
    functionName: "owner",
  });

  const [questionInput, setQuestionInput] = useState("");
  const [txStatus, setTxStatus] = useState<TxStatus>("idle");
  const [txMessage, setTxMessage] = useState<string | null>(null);

  const { writeContractAsync, isMining } = useScaffoldWriteContract(
    "BinaryVoting" as any,
  );

  const results = rawResults as any;

  const question = (results?.[0] as string | undefined) ?? "";
  const forVotes = (results?.[1] as bigint | undefined) ?? 0n;
  const againstVotes = (results?.[2] as bigint | undefined) ?? 0n;
  const isOpen = (results?.[3] as boolean | undefined) ?? false;
  const round = (results?.[4] as bigint | undefined) ?? 0n;

  const isOwner =
    owner && address
      ? (owner as string).toLowerCase() === address.toLowerCase()
      : false;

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

  const handleStartVoting = async () => {
    if (!isOwner) {
      setTxStatus("error");
      setTxMessage("Только владелец контракта может запускать голосование.");
      return;
    }
    const trimmed = questionInput.trim();
    if (!trimmed) {
      setTxStatus("error");
      setTxMessage("Введите непустой текст вопроса.");
      return;
    }
    if (isOpen) {
      setTxStatus("error");
      setTxMessage("Сначала завершите текущий раунд.");
      return;
    }

    try {
      setPending("Запуск нового раунда голосования...");
      const writer = writeContractAsync as any;
      const tx = await writer({
        functionName: "startVoting" as any,
        args: [trimmed] as any,
      });
      if (tx && typeof (tx as any).wait === "function") {
        await (tx as any).wait();
      }
      setSuccess("Новый раунд голосования успешно запущен.");
      setQuestionInput("");
    } catch (e) {
      setError(e, "Ошибка при запуске голосования.");
    }
  };

  const handleEndVoting = async () => {
    if (!isOwner) {
      setTxStatus("error");
      setTxMessage("Только владелец контракта может завершать голосование.");
      return;
    }
    if (!isOpen) {
      setTxStatus("error");
      setTxMessage("Голосование уже закрыто.");
      return;
    }

    try {
      setPending("Завершение текущего раунда голосования...");
      const writer = writeContractAsync as any;
      const tx = await writer({
        functionName: "endVoting" as any,
        args: [] as any,
      });
      if (tx && typeof (tx as any).wait === "function") {
        await (tx as any).wait();
      }
      setSuccess("Голосование успешно завершено.");
    } catch (e) {
      setError(e, "Ошибка при завершении голосования.");
    }
  };

  const isAnyTxPending = txStatus === "pending" || isMining;

  return (
    <div className="flex flex-col gap-6 p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-semibold">Панель администратора голосования</h1>

      <div className="rounded-2xl border border-amber-500/60 p-4 bg-[#12081f] shadow flex flex-col gap-3">
        <h2 className="text-lg font-medium">Информация об администраторе</h2>
        <p className="text-sm text-gray-400">
          Владелец контракта:{" "}
          <span className="break-all text-xs">{(owner as string) ?? "—"}</span>
        </p>
        <p className="text-sm text-gray-400">
          Ваш адрес:{" "}
          <span className="break-all text-xs">
            {address ?? "кошелёк не подключён"}
          </span>
        </p>
        {!isOwner && (
          <p className="text-sm text-red-400">
            Вы не являетесь владельцем контракта. Управление голосованием
            недоступно.
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-gray-700 p-4 bg-[#050816] shadow flex flex-col gap-3">
        <h2 className="text-lg font-medium">Текущее состояние голосования</h2>
        <p className="text-sm text-gray-300">
          Номер раунда:{" "}
          <span className="font-mono">{round.toString()}</span>
        </p>
        <p className="text-sm text-gray-300">
          Текущий вопрос:{" "}
          <span className="text-gray-100">
            {question || "— активного вопроса нет"}
          </span>
        </p>
        <p className="text-sm text-gray-300">
          Статус голосования:{" "}
          <span className={isOpen ? "text-green-400" : "text-red-400"}>
            {isOpen ? "открыто" : "закрыто"}
          </span>
        </p>
        <p className="text-sm text-gray-300">
          Голосов «ЗА»: {forVotes.toString()}
        </p>
        <p className="text-sm text-gray-300">
          Голосов «ПРОТИВ»: {againstVotes.toString()}
        </p>
      </div>

      <div className="rounded-2xl border border-blue-500/60 p-4 bg-[#050816] shadow flex flex-col gap-4">
        <h2 className="text-lg font-medium">Управление раундами голосования</h2>

        <div className="flex flex-col gap-2">
          <label className="text-sm text-gray-300">
            Вопрос для нового раунда
          </label>
          <input
            type="text"
            value={questionInput}
            onChange={e => setQuestionInput(e.target.value)}
            placeholder="Введите текст вопроса"
            className="w-full px-3 py-2 rounded-xl bg-transparent border border-gray-600 text-gray-100 text-sm outline-none focus:border-blue-400"
          />
          <p className="text-xs text-gray-500">
            Новый раунд можно запускать только при закрытом текущем голосовании.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleStartVoting}
            disabled={!isOwner || isOpen || isAnyTxPending}
            className="px-4 py-2 rounded-xl border border-green-500 hover:bg-green-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Запустить новый раунд
          </button>
          <button
            onClick={handleEndVoting}
            disabled={!isOwner || !isOpen || isAnyTxPending}
            className="px-4 py-2 rounded-xl border border-red-500 hover:bg-red-600/20 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Завершить текущий раунд
          </button>
        </div>

        {txStatus !== "idle" && txMessage && (
          <div
            className={`mt-2 text-sm ${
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