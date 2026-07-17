import { useEffect, useCallback } from "react";
import { FileItem, FileStatus, TranslationTier } from "../types";
import {
  translateBatchStream,
  getEffectiveModelsForTier,
} from "../geminiService";
import {
  BATCH_MISSING_TAG_WARNING,
  countForeignChars,
  formatBookStyle,
  validateTranslationIntegrity,
  fixMergedTitle,
} from "../src/utils/text";
import { quotaManager } from "../utils/quotaManager";

export const useTranslator = (
  core: any,
  ui: any,
  sharedState: any,
  smartFixFns: any,
) => {
  const {
    isProcessing,
    setIsProcessing,
    activeBatches,
    setActiveBatches,
    processingQueue,
    setProcessingQueue,
    translationTier,
    setTranslationTier,
    startTime,
    setStartTime,
    setEndTime,
    isSmartAutoMode,
    setIsSmartAutoMode,
    autoFixEnabled,
    setAutoFixEnabled,
    retryTrigger,
    setRetryTrigger,
    isFixPhaseRef,
    scheduledBatchesRef,
    runIdRef,
    isProcessingRef,
    effectiveDictionary,
    filesRef,
  } = sharedState;

  const { handleSmartFix, handleFixRemainingRaw } = smartFixFns;

  const processBatch = useCallback(
    async (batchIds: string[], tier: TranslationTier, myRunId: number) => {
      if (!isProcessing || myRunId !== runIdRef?.current) return;

      const batchFiles = filesRef?.current.filter((f: FileItem) =>
        batchIds.includes(f.id),
      );
      if (batchFiles.length === 0) return;

      const firstFileName = batchFiles[0].name;
      const lastFileName = batchFiles[batchFiles.length - 1].name;
      const batchStartTime = Date.now();
      ui.addLog(
        `🚀 Bắt đầu dịch gộp (Batch) ${batchFiles.length} tệp (từ ${firstFileName} đến ${lastFileName})`,
        "info",
      );

      const inputs = batchFiles.map((f) => ({
        id: f.id,
        content: f.content,
        name: f.name,
        fileRetryCount: f.retryCount || 0,
      }));

      core.setFiles((prev: FileItem[]) =>
        prev.map((f: FileItem) =>
          batchIds.includes(f.id)
            ? { ...f, status: FileStatus.PROCESSING, usedModel: undefined }
            : f,
        ),
      );

      try {
        if (myRunId !== runIdRef?.current) return;

        // Throttled updater to prevent React crash from too many state updates during streaming
        const pendingUpdates = new Map<string, string>();
        let updateTimeout: any = null;
        const flushUpdates = () => {
          if (pendingUpdates.size > 0 && myRunId === runIdRef?.current) {
            const updates = new Map(pendingUpdates);
            pendingUpdates.clear();
            core.setFiles((prev: FileItem[]) =>
              prev.map((f: FileItem) =>
                updates.has(f.id)
                  ? { ...f, translatedContent: updates.get(f.id)! }
                  : f,
              ),
            );
          }
          updateTimeout = null;
        };

        const resultsMap = await translateBatchStream(
          inputs,
          core.promptTemplate,
          effectiveDictionary,
          core.storyInfo.contextNotes,
          core.enabledModels,
          "", // previousBatchContext
          (fileId, partialContent) => {
            if (myRunId === runIdRef?.current) {
              pendingUpdates.set(fileId, partialContent);
              if (!updateTimeout) {
                updateTimeout = setTimeout(flushUpdates, 500); // 500ms throttle
              }
            }
          }, // onUpdate
          (msg) => {
            if (myRunId === runIdRef?.current) ui.addLog(msg, "info");
          },
          tier,
          core.enabledModels,
          core.storyInfo,
          undefined, // preferredModelId
          () => myRunId !== runIdRef?.current, // shouldAbort
          core.ratioLimits,
          0, // retryCount
          core.systemInstruction || "" // systemInstructionUI
        );

        // Flush any remaining updates
        if (updateTimeout) {
          clearTimeout(updateTimeout);
          flushUpdates();
        }

        if (myRunId !== runIdRef?.current) return;
        const batchEndTime = Date.now();
        const processingDuration = batchEndTime - batchStartTime;

        let successCount = 0;
        const ratioErrorFiles: { name: string; reason: string }[] = [];
        const missingResultFiles: { name: string; reason: string }[] = [];

        core.setFiles((prev: FileItem[]) => {
          const newFiles = [...prev];
          let hasChanges = false;

          batchIds.forEach((id) => {
            const fIndex = newFiles.findIndex((f) => f.id === id);
            if (fIndex !== -1) {
              const f = newFiles[fIndex];
              if (resultsMap.results.has(id)) {
                const resultText = resultsMap.results.get(id);
                if (resultText) {
                  const finalContent = resultText;
                  const fixedContent = fixMergedTitle(finalContent);
                  const cleanContent = formatBookStyle(
                    fixedContent,
                    f.content,
                    core.storyInfo?.enableTitleFormatting !== false,
                    core.storyInfo?.titleFormat,
                    core.storyInfo?.enableAutoFormat !== false,
                  );
                  const remainingRaw = countForeignChars(cleanContent);

                  const integrity = validateTranslationIntegrity(
                    f.content,
                    cleanContent,
                    core.ratioLimits,
                    core.storyInfo?.languages?.[0],
                  );

                  let status = FileStatus.COMPLETED;
                  let errorMessage: string | undefined = undefined;
                  let ratioWarning: string | undefined = undefined;

                  if (!integrity.isValid) {
                    const maxRetries = isFixPhaseRef?.current ? 1 : 4;
                    if ((f.retryCount || 0) < maxRetries) {
                      status = FileStatus.IDLE;
                      errorMessage = `${integrity.reason} - Đang thử lại (${(f.retryCount || 0) + 1}/${maxRetries})`;
                    } else {
                      status = FileStatus.ERROR;
                      errorMessage = `${integrity.reason} - Tệp lỗi nhiều lần, nên dùng tính năng Cứu hộ`;
                      ratioErrorFiles.push({
                        name: f.name,
                        reason: integrity.reason || "Lỗi không xác định",
                      });
                    }
                  } else if (cleanContent.includes(BATCH_MISSING_TAG_WARNING)) {
                    errorMessage = "Cảnh báo: Thiếu thẻ kết thúc trong batch";
                    successCount++;
                  } else {
                    successCount++;
                  }

                  newFiles[fIndex] = {
                    ...f,
                    status: status,
                    translatedContent: cleanContent,
                    remainingRawCharCount: remainingRaw,
                    usedModel: resultsMap.model,
                    errorMessage: errorMessage,
                    processingDuration: processingDuration,
                    retryCount:
                      status === FileStatus.IDLE
                        ? (f.retryCount || 0) + 1
                        : f.retryCount,
                    integrityRatio: integrity.ratio,
                    isFragmentedSource:
                      integrity.isFragmentedSource || f.isFragmentedSource,
                    ratioWarning: ratioWarning || undefined,
                  };
                  hasChanges = true;
                } else {
                  missingResultFiles.push({
                    name: f.name,
                    reason: "Lỗi API (không xác định)",
                  });
                  const maxRetries = isFixPhaseRef?.current ? 1 : 4;
                  if ((f.retryCount || 0) < maxRetries) {
                    newFiles[fIndex] = {
                      ...f,
                      status: FileStatus.IDLE,
                      errorMessage: `Lỗi không xác định từ API - Đang thử lại (${(f.retryCount || 0) + 1}/${maxRetries})`,
                      retryCount: (f.retryCount || 0) + 1,
                    };
                  } else {
                    newFiles[fIndex] = {
                      ...f,
                      status: FileStatus.ERROR,
                      errorMessage:
                        "Lỗi không xác định từ API - Tệp lỗi nhiều lần, nên dùng tính năng Cứu hộ",
                    };
                  }
                  hasChanges = true;
                }
              } else {
                missingResultFiles.push({
                  name: f.name,
                  reason: "AI Không trả về kết quả",
                });
                const maxRetries = isFixPhaseRef?.current ? 1 : 4;
                if ((f.retryCount || 0) < maxRetries) {
                  newFiles[fIndex] = {
                    ...f,
                    status: FileStatus.IDLE,
                    errorMessage: `Không nhận được kết quả cho file này - Đang thử lại (${(f.retryCount || 0) + 1}/${maxRetries})`,
                    retryCount: (f.retryCount || 0) + 1,
                  };
                } else {
                  newFiles[fIndex] = {
                    ...f,
                    status: FileStatus.ERROR,
                    errorMessage:
                      "Không nhận được kết quả cho file này - Tệp lỗi nhiều lần, nên dùng tính năng Cứu hộ",
                  };
                }
                hasChanges = true;
              }
            }
          });
          return hasChanges ? newFiles : prev;
        });

        if (myRunId === runIdRef?.current) {
          const batchEndTime = Date.now();
          const durationStr = (processingDuration / 1000).toFixed(1);

          const fragmentedWarningFiles = batchFiles.filter((f) => {
            const updated = filesRef?.current.find(
              (x: FileItem) => x.id === f.id,
            );
            return (
              updated.isFragmentedSource &&
              updated.status === FileStatus.COMPLETED &&
              updated.ratioWarning
            );
          });
          const realErrorFiles = [...ratioErrorFiles];

          let icon = "✅";
          const hasErrors =
            realErrorFiles.length > 0 || missingResultFiles.length > 0;
          if (hasErrors) {
            if (successCount > 0) {
              icon = "⚠️";
            } else {
              icon = "❌";
            }
          }

          let logMsg = `${icon} Hoàn tất dịch gộp (Batch) ${batchFiles.length} tệp (${firstFileName} → ${lastFileName}) | ${durationStr}s | Thành công: ${successCount} | Thất bại: ${batchFiles.length - successCount}`;

          if (realErrorFiles.length > 0) {
            logMsg += `\n| 📛 Chi tiết lỗi Ratio/Integrity (${realErrorFiles.length}):\n${realErrorFiles.map((e) => `  - ${e.name}: ${e.reason}`).join("\n")}`;
          }
          if (missingResultFiles.length > 0) {
            logMsg += `\n| 🚫 Nhận thiếu/nhầm kết quả (${missingResultFiles.length}):\n${missingResultFiles.map((e) => `  - ${e.name}: ${e.reason}`).join("\n")}`;
          }

          const logLevel = hasErrors
            ? successCount === 0
              ? "error"
              : "warning"
            : "success";

          ui.addLog(logMsg, logLevel);

          if (realErrorFiles.length > 0) {
            realErrorFiles.forEach((err) => {
              // The file metadata like integrityRatio and errorMessage might be slightly delayed in filesRef
              // but logging the name is the most important part.
              ui.addLog(
                `  📋 ${err.name} đã bị bỏ qua do lỗi sau khi hết số lần thử.`,
                "warning",
              );
            });
          }
        }
      } catch (error: any) {
        if (myRunId !== runIdRef?.current || error.message === "ABORTED")
          return;
        ui.addLog(`❌ Lỗi Batch: ${error.message}`, "error");

        const isAllQuotaExhausted = error.message.includes(
          "Tất cả model khả dụng đã hết Quota hoặc bị tắt",
        );

        core.setFiles((prev: FileItem[]) =>
          prev.map((f: FileItem) => {
            if (batchIds.includes(f.id)) {
              const isSafetyError =
                error.message.includes("bộ lọc an toàn") ||
                error.message.includes("Safety") ||
                error.message.includes("BLOCKLIST") ||
                error.message.includes("PROHIBITED_CONTENT");

              if (isAllQuotaExhausted) {
                return {
                  ...f,
                  status: FileStatus.ERROR,
                  errorMessage: "Hết Quota tất cả model khả dụng",
                };
              }
              if (isSafetyError) {
                return {
                  ...f,
                  status: FileStatus.ERROR,
                  errorMessage: `Bị chặn do lỗi bộ lọc an toàn (Safety Filter)`,
                };
              }
              if (
                error.message.includes("429") ||
                error.message.includes("Quota")
              ) {
                return {
                  ...f,
                  status: FileStatus.IDLE,
                  retryCount: (f.retryCount || 0) + 1,
                  errorMessage: "Lỗi Quota (429) - Sẽ thử lại",
                };
              }

              const maxRetries = isFixPhaseRef?.current ? 1 : 4;
              if ((f.retryCount || 0) < maxRetries) {
                return {
                  ...f,
                  status: FileStatus.IDLE,
                  retryCount: (f.retryCount || 0) + 1,
                  errorMessage: `Lỗi: ${error.message} - Đang thử lại (${(f.retryCount || 0) + 1}/${maxRetries})`,
                };
              }
              return {
                ...f,
                status: FileStatus.ERROR,
                errorMessage: `Lỗi: ${error.message} - Tệp lỗi nhiều lần, nên dùng tính năng Cứu hộ`,
              };
            }
            return f;
          }),
        );

        if (isAllQuotaExhausted) {
          ui.addToast(
            "Tất cả model khả dụng đã hết Quota. Dừng dịch batch này.",
            "error",
          );
          if (myRunId === runIdRef?.current) {
            setProcessingQueue([]);
            setEndTime(Date.now());
            setIsSmartAutoMode(false);
            setAutoFixEnabled(false);
            isFixPhaseRef.current = false;
          }
        } else if (
          error.message.includes("429") ||
          error.message.includes("Quota")
        ) {
          ui.addToast("Lỗi Quota (429). Đang tạm dừng 30s...", "warning");
          await new Promise((resolve) => setTimeout(resolve, 30000));
          if (myRunId === runIdRef?.current) {
            setRetryTrigger((prev) => prev + 1);
          }
        } else {
          const maxRetries = isFixPhaseRef?.current ? 1 : 4;
          const maxRetryCount = Math.max(
            ...batchFiles.map((f) => f.retryCount || 0),
          );
          if (maxRetryCount < maxRetries) {
            const waitTime = Math.pow(2, maxRetryCount + 1) * 1000; // 2s, 4s, 8s
            ui.addLog(
              `⏳ Tạm dừng ${waitTime / 1000}s trước khi thử lại...`,
              "warning",
            );
            await new Promise((resolve) => setTimeout(resolve, waitTime));
            if (myRunId === runIdRef?.current) {
              setRetryTrigger((prev) => prev + 1);
            }
          }
        }
      } finally {
        setActiveBatches((prev) => Math.max(0, prev - 1));
        batchIds.forEach((id) => scheduledBatchesRef?.current.delete(id));
      }
    },
    [
      isProcessing,
      effectiveDictionary,
      core,
      ui,
      setRetryTrigger,
      setActiveBatches,
      scheduledBatchesRef,
      runIdRef,
      filesRef,
      isFixPhaseRef,
      setAutoFixEnabled,
      setEndTime,
      setIsSmartAutoMode,
      setProcessingQueue,
    ],
  );

  useEffect(() => {
    if (!isProcessing) return;

    const myRunId = runIdRef?.current;
    const currentFiles = filesRef?.current;
    const pendingFiles = currentFiles.filter(
      (f: FileItem) =>
        f.status === FileStatus.IDLE &&
        processingQueue.includes(f.id) &&
        !scheduledBatchesRef?.current.has(f.id),
    );

    if (pendingFiles.length === 0 && activeBatches === 0) {
      if (isSmartAutoMode && !isFixPhaseRef?.current) {
        const hasIssues = handleSmartFix();
        if (!hasIssues) {
          setIsProcessing(false);
          setEndTime(Date.now());
          setIsSmartAutoMode(false);
          setAutoFixEnabled(false);
          ui.addToast("Hoàn tất quy trình dịch tự động thông minh!", "success");
          core.saveSession(true);
        }
      } else if (isSmartAutoMode && isFixPhaseRef?.current && autoFixEnabled) {
        const rawFiles = currentFiles.filter(
          (f: FileItem) =>
            f.status === FileStatus.COMPLETED && f.remainingRawCharCount > 0,
        );
        if (rawFiles.length > 0) {
          ui.addLog(
            `🔄 Tiến trình Autofix sót raw: Tìm thấy ${rawFiles.length} tệp còn sót Raw, tự động chuyển sang bước dò và dịch lại...`,
            "info",
          );
          handleFixRemainingRaw();
        } else {
          setIsProcessing(false);
          setEndTime(Date.now());
          setIsSmartAutoMode(false);
          setAutoFixEnabled(false);
          isFixPhaseRef.current = false;
          ui.addToast("Hoàn tất quy trình dịch tự động thông minh!", "success");
          core.saveSession(true);
        }
      } else {
        setIsProcessing(false);
        setEndTime(Date.now());
        ui.addToast("Hoàn tất dịch hàng đợi!", "success");
        core.saveSession(true);
      }
      return;
    }

    let maxConcurrentBatches = 3;
    if (core.concurrency === "auto") {
      if (translationTier === "lite") {
        maxConcurrentBatches = 3;
      } else if (translationTier === "flash") {
        maxConcurrentBatches = 3;
      } else if (translationTier === "normal") {
        maxConcurrentBatches = 2;
      } else if (translationTier === "pro") {
        maxConcurrentBatches = 2;
      } else if (translationTier === "full") {
        maxConcurrentBatches = 3;
      }
    } else {
      maxConcurrentBatches =
        typeof core.concurrency === "number"
          ? core.concurrency
          : parseInt(core.concurrency) || 3;
    }

    if (activeBatches < maxConcurrentBatches && pendingFiles.length > 0) {
      const lang = core.storyInfo.languages?.[0]?.toLowerCase() || "";
      const isLatin =
        lang.includes("việt") ||
        lang.includes("convert") ||
        lang.includes("en") ||
        lang.includes("anh");
      const limits = isLatin
        ? core.batchLimits?.latin || {
            v35: 5,
            v3: 15,
            v31: 15,
            v25: 6,
            maxTotalChars: 100000,
          }
        : core.batchLimits?.complex || {
            v35: 5,
            v3: 15,
            v31: 15,
            v25: 6,
            maxTotalChars: 50000,
          };
      const currentTier =
        translationTier === "lite"
          ? "lite"
          : isFixPhaseRef?.current
            ? "pro"
            : translationTier;
      const effectiveModels = getEffectiveModelsForTier(
        currentTier,
        "translate",
        core.enabledModels,
      );
      const bestModel =
        quotaManager.getBestModelForTask(effectiveModels) || effectiveModels[0];

      let batchSize = 15;
      if (bestModel.includes("3.5")) {
        batchSize = parseInt(String(limits.v35)) || 5;
      } else if (bestModel.includes("3.1")) {
        batchSize = parseInt(String(limits.v31)) || 15;
      } else if (bestModel.includes("3-") || bestModel.includes("3.0")) {
        batchSize = parseInt(String(limits.v3)) || 15;
      } else if (bestModel.includes("2.5")) {
        batchSize = parseInt(String(limits.v25)) || 6;
      } else {
        batchSize = parseInt(String(limits.v3)) || 15;
      }

      batchSize = Math.max(1, isNaN(batchSize) ? 15 : batchSize);

      let maxChars = limits.maxTotalChars || (isLatin ? 100000 : 50000);

      // Co giãn theo tỷ lệ (nếu cấu hình batch lớn hơn chuẩn 15 thì tăng maxChars tương ứng).
      // Với batch nhỏ (ví dụ 6 của 2.5 Pro), giữ nguyên maxChars gốc để "đảm bảo tối đa 6 tệp nếu chưa chạm 55k".
      if (batchSize > 15) {
        maxChars = Math.floor(maxChars * (batchSize / 15));
      }

      const nextBatchFiles = [];
      let currentChars = 0;
      for (let i = 0; i < pendingFiles.length && i < batchSize; i++) {
        const f = pendingFiles[i];
        const charCount = f.content.length;
        if (nextBatchFiles.length > 0 && currentChars + charCount > maxChars) {
          break; // Ensure at least 1 file, but stop if limit exceeded
        }
        nextBatchFiles.push(f);
        currentChars += charCount;
      }

      const batchIds = nextBatchFiles.map((f) => f.id);

      batchIds.forEach((id) => scheduledBatchesRef?.current.add(id));
      setActiveBatches((prev) => prev + 1);

      processBatch(batchIds, currentTier, myRunId);
    }
  }, [
    isProcessing,
    processingQueue,
    activeBatches,
    core.concurrency,
    core.batchLimits,
    translationTier,
    processBatch,
    isSmartAutoMode,
    autoFixEnabled,
    retryTrigger,
    handleSmartFix,
    handleFixRemainingRaw,
    setIsProcessing,
    setEndTime,
    setIsSmartAutoMode,
    setAutoFixEnabled,
    ui,
    core,
    scheduledBatchesRef,
    runIdRef,
    isFixPhaseRef,
    filesRef,
    setActiveBatches,
    isProcessingRef,
  ]);

  const executeProcessing = (
    smartAuto: boolean = false,
    overrideTier?: TranslationTier,
  ) => {
    const hasSelection = ui.selectedFiles && ui.selectedFiles.size > 0;

    const filesToReset = core.files.filter((f: FileItem) => {
      if (hasSelection && !ui.selectedFiles.has(f.id)) return false;
      if (f.status === FileStatus.ERROR) return true;
      if (
        f.status === FileStatus.PROCESSING ||
        f.status === FileStatus.REPAIRING
      )
        return true;
      if (f.status === FileStatus.COMPLETED && f.translatedContent) {
        if (f.translatedContent.trim() === f.content.trim()) return true;
        if (f.translatedContent.includes(BATCH_MISSING_TAG_WARNING))
          return true;
        if (f.remainingRawCharCount > 100) return true;
      }
      return false;
    });

    const resetIds = new Set(filesToReset.map((f) => f.id));

    const queue = core.files
      .filter((f: FileItem) => {
        if (hasSelection && !ui.selectedFiles.has(f.id)) return false;
        return f.status === FileStatus.IDLE || resetIds.has(f.id);
      })
      .map((f: FileItem) => f.id);

    if (queue.length === 0) {
      ui.addToast("Không có file nào để dịch", "info");
      return false;
    }

    if (runIdRef) runIdRef.current += 1;
    if (scheduledBatchesRef) scheduledBatchesRef.current.clear();
    setProcessingQueue(queue);
    setIsSmartAutoMode(smartAuto);
    setAutoFixEnabled(smartAuto);
    setStartTime(Date.now());
    setEndTime(null);
    setIsProcessing(true);
    isFixPhaseRef.current = false;

    const currentTier = overrideTier || translationTier;

    core.setFiles((prev: FileItem[]) =>
      prev.map((f: FileItem) => {
        if (queue.includes(f.id)) {
          return {
            ...f,
            status: FileStatus.IDLE,
            retryCount: 0,
            usedModel: undefined,
            errorMessage: resetIds.has(f.id)
              ? "Đã tự động reset để dịch lại"
              : undefined,
            translatedContent: resetIds.has(f.id) ? null : f.translatedContent,
            remainingRawCharCount: resetIds.has(f.id)
              ? 0
              : f.remainingRawCharCount,
          };
        }
        return f;
      }),
    );

    ui.addToast(
      `Bắt đầu dịch ${queue.length} file (${currentTier} tier)${smartAuto ? " - Smart Auto Mode" : ""}...`,
      "info",
    );
    if (resetIds.size > 0) {
      ui.addLog(
        `🔄 Auto Continue: Đã tự động reset và nối tiếp ${resetIds.size} file lỗi/treo/nghi vấn vào hàng đợi.`,
        "info",
      );
    }
    return true;
  };

  const stopProcessing = () => {
    // We don't increment runIdRef?.current here, so the current batch won't be aborted
    setIsProcessing(false);
    setProcessingQueue([]);
    // We don't clear scheduledBatchesRef or activeBatches here, let them finish naturally
    setEndTime(Date.now());
    setIsSmartAutoMode(false);
    setAutoFixEnabled(false);
    isFixPhaseRef.current = false;
    ui.addToast(
      "Đã dừng tự động dịch. Đang chờ các batch hiện tại hoàn tất...",
      "warning",
    );
    // We don't set PROCESSING files to IDLE, we let them finish
  };

  const handleRetranslateConfirm = (
    selectedIds: string[],
    keepOld: boolean,
    tier: TranslationTier,
  ) => {
    if (selectedIds.length === 0) {
      ui.addToast("Chưa chọn file nào để dịch lại.", "warning");
      return;
    }
    core.setFiles((prev: FileItem[]) =>
      prev.map((f: FileItem) =>
        selectedIds.includes(f.id)
          ? {
              ...f,
              status: FileStatus.IDLE,
              translatedContent: keepOld ? f.translatedContent : null,
              remainingRawCharCount: 0,
              retryCount: 0,
              usedModel: undefined,
            }
          : f,
      ),
    );

    const newQueue = Array.from(new Set([...processingQueue, ...selectedIds]));
    setProcessingQueue(newQueue);
    setTranslationTier(tier);
    setIsProcessing(true);
    if (!startTime) setStartTime(Date.now());
    ui.addToast(
      `Đã thêm ${selectedIds.length} file vào hàng đợi dịch lại (${tier} tier).`,
      "success",
    );
  };

  return {
    processBatch,
    executeProcessing,
    stopProcessing,
    handleRetranslateConfirm,
  };
};
