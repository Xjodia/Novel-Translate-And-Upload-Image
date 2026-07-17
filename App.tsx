
import React, { useEffect, useState } from 'react';
import { MainUI } from './components/MainUI';
import { ModalManager } from './components/ModalManager';
import { ToastContainer, LoadingModal, RawDownloadModal } from './src/components/modals';
import { Loader2, AlertTriangle } from 'lucide-react';
import { IntroPage } from './components/IntroPage';

import { useCoreState } from './hooks/useCoreState';
import { useUIState } from './hooks/useUIState';
import { useFileHandler } from './hooks/useFileHandler';
import { useTranslationEngine } from './hooks/useTranslationEngine';
import { useAutomation } from './hooks/useAutomation';
import { useAppHandlers } from './hooks/useAppHandlers';

import { FileStatus, RatioLimits } from './types';
import { DEFAULT_PROMPT, generateBasePrompt } from './constants';
import { downloadTextFile } from './utils/fileHelpers';
import { quotaManager } from './utils/quotaManager';
import { countForeignChars } from './src/utils/text';

const App: React.FC = () => {
  const [hasSeenIntro, setHasSeenIntro] = useState<boolean>(false);
  const [forceShowIntro, setForceShowIntro] = useState<boolean>(false);

  // 1. Initialize State Hooks
  const ui = useUIState();
  const core = useCoreState(ui.addToast);
  
  // 2. Initialize Logic Hooks (Dependency Injection)
  const engine = useTranslationEngine(core, ui);
  const fileHandler = useFileHandler(core, ui, () => {
      ui.setActiveTab('workspace');
      ui.setCurrentPage(1);
  });
  const automation = useAutomation(core, ui, engine, fileHandler);
  const appHandlers = useAppHandlers(core, ui, fileHandler, engine, automation);

  // --- Helpers that bridge hooks ---
  
  // Auto-sync Cover Image Preview whenever core.coverImage changes
    const { setCoverPreviewUrl } = ui;
    useEffect(() => {
        if (core.coverImage) {
            const url = URL.createObjectURL(core.coverImage);
            setCoverPreviewUrl(url);
            return () => URL.revokeObjectURL(url);
        } else {
            setCoverPreviewUrl(null);
        }
    }, [core.coverImage, setCoverPreviewUrl]);

    const { setRatioLimits } = core;
    useEffect(() => {
      setRatioLimits((prev: RatioLimits) => {
          let updated = false;
          const newLimits = { ...prev };
          
          // Migrate old defaults to new tight defaults
          if (newLimits.vn.min === 0.5) { newLimits.vn.min = 0.7; updated = true; }
          if (newLimits.vn.max === 2.0) { newLimits.vn.max = 1.4; updated = true; }
          if (newLimits.en.min === 0.5) { newLimits.en.min = 0.7; updated = true; }
          if (newLimits.en.max === 2.5) { newLimits.en.max = 1.4; updated = true; }
          if (newLimits.krjp.min === 0.5) { newLimits.krjp.min = 0.7; updated = true; }
          if (newLimits.krjp.max === 5.0) { newLimits.krjp.max = 3.5; updated = true; }
          if (newLimits.cn.min === 1.5) { newLimits.cn.min = 2.7; updated = true; }
          if (newLimits.cn.max === 6.0) { newLimits.cn.max = 4.4; updated = true; }

          // Legacy patch for missing values (if undefined)
          if (!newLimits.vn.min) { newLimits.vn.min = 0.7; updated = true; }
          if (!newLimits.vn.max) { newLimits.vn.max = 1.4; updated = true; }
          if (!newLimits.en.min) { newLimits.en.min = 0.7; updated = true; }
          if (!newLimits.en.max) { newLimits.en.max = 1.4; updated = true; }
          if (!newLimits.krjp.max) { newLimits.krjp.max = 3.5; updated = true; }
          if (!newLimits.krjp.min) { newLimits.krjp.min = 0.7; updated = true; }
          if (!newLimits.cn.min) { newLimits.cn.min = 2.7; updated = true; }
          if (!newLimits.cn.max) { newLimits.cn.max = 4.4; updated = true; }
          
          return updated ? newLimits : prev;
      });
    }, [setRatioLimits]); // Run only once on mount

  // Visible Files Calculation
  const visibleFiles = React.useMemo(() => {
        const filtered = core.files;
        if (ui.currentPage === 0) return filtered;
        const startIndex = (ui.currentPage - 1) * 50;
        return filtered.slice(startIndex, startIndex + 50);
  }, [core.files, ui.currentPage]);

  const totalPages = Math.ceil(core.files.length / 50);

  // Stats
  const stats = {
      total: core.files.length,
      completed: core.files.filter(f => f.status === FileStatus.COMPLETED).length,
      failed: core.files.filter(f => f.status === FileStatus.ERROR).length,
      processing: core.files.filter(f => f.status === FileStatus.PROCESSING || f.status === FileStatus.REPAIRING).length,
      pending: core.files.filter(f => f.status === FileStatus.IDLE).length
  };
  const progressPercentage = engine.isCustomFixing && engine.customFixProgress
    ? Math.round((engine.customFixProgress.completed / engine.customFixProgress.total) * 100)
    : core.files.length > 0 ? Math.round(((stats.completed + stats.failed) / core.files.length) * 100) : 0;

  if (!hasSeenIntro || forceShowIntro) {
      return <IntroPage onEnter={() => {
          setHasSeenIntro(true);
          setForceShowIntro(false);
      }} isFirstTime={!hasSeenIntro} />;
  }

  // Render
  if (!core.isLoaded) {
      return ( <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 text-slate-600 animate-in fade-in"> <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" /> <h2 className="text-xl font-bold">Đang tải dữ liệu...</h2> </div> );
  }

  if (core.isResetting) {
      return ( <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 text-slate-600 animate-in fade-in"> <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" /> <h2 className="text-xl font-bold">Resetting System...</h2> </div> );
  }

  return (
    <div className={`h-[100dvh] w-screen flex flex-col font-sans transition-colors duration-300 overflow-hidden ${ui.isDarkMode ? 'dark bg-slate-950 text-slate-200' : 'bg-slate-50 text-slate-800'}`} onDragOver={e => {e.preventDefault(); ui.setIsDragging(true)}} onDragLeave={e => {e.preventDefault(); ui.setIsDragging(false)}} onDrop={e => {e.preventDefault(); ui.setIsDragging(false); if(e.dataTransfer.files) fileHandler.processFiles(Array.from(e.dataTransfer.files));}}>
      <ToastContainer toasts={ui.toasts} removeToast={ui.removeToast} />
      {ui.importProgress && <LoadingModal isOpen={!!ui.importProgress} progress={ui.importProgress} />}
      {ui.actionProgress && <LoadingModal isOpen={!!ui.actionProgress} progress={ui.actionProgress} />}
      
      <RawDownloadModal isOpen={ui.showRawDownloadModal} onClose={() => ui.setShowRawDownloadModal(false)} onConfirm={(parts) => fileHandler.handleDownloadRaw(parts)} />

      <ModalManager 
        // State Props
        showPasteModal={ui.showPasteModal} setShowPasteModal={ui.setShowPasteModal}
        showFindReplace={ui.showFindReplace} setShowFindReplace={ui.setShowFindReplace}
        confirmModal={ui.confirmModal} setConfirmModal={ui.setConfirmModal}
        importModal={ui.importModal} setImportModal={ui.setImportModal}
        splitterModal={ui.splitterModal} setSplitterModal={ui.setSplitterModal}
        zipActionModal={ui.zipActionModal} setZipActionModal={ui.setZipActionModal}
        showGuide={ui.showGuide} setShowGuide={ui.setShowGuide}
        showStartOptions={ui.showStartOptions} setShowStartOptions={ui.setShowStartOptions}
        showNameAnalysisModal={ui.showNameAnalysisModal} setShowNameAnalysisModal={ui.setShowNameAnalysisModal}
        showSmartStartModal={ui.showSmartStartModal} setShowSmartStartModal={ui.setShowSmartStartModal}
        showChangelog={ui.showChangelog} setShowChangelog={ui.setShowChangelog}
        editingFileId={ui.editingFileId} setEditingFileId={ui.setEditingFileId}
        showRetranslateModal={ui.showRetranslateModal} setShowRetranslateModal={ui.setShowRetranslateModal}
        showEpubModal={ui.showEpubModal} setShowEpubModal={ui.setShowEpubModal}
        showLogs={ui.showLogs} setShowLogs={ui.setShowLogs}
        systemLogs={ui.systemLogs} clearLogs={ui.clearLogs}
        showPromptDesigner={ui.showPromptDesigner} setShowPromptDesigner={ui.setShowPromptDesigner}
        showAutomationModal={ui.showAutomationModal} setShowAutomationModal={ui.setShowAutomationModal}
        
        // Data Props
        files={core.files}
        storyInfo={core.storyInfo}
        setStoryInfo={core.setStoryInfo}
        coverImage={core.coverImage}
        setCoverImage={core.setCoverImage}
        dictionary={core.additionalDictionary}
        setAdditionalDictionary={core.setAdditionalDictionary}
        promptTemplate={core.promptTemplate}
        totalFiles={core.files.length}
        selectedCount={ui.selectedFiles.size}
        isOptimizingPrompt={ui.isOptimizingPrompt}
        
        // Handlers from Hooks
        handlePasteConfirm={fileHandler.handlePasteConfirm}
        handleImportAppend={fileHandler.handleImportAppend}
        handleImportOverwrite={fileHandler.handleImportOverwrite}
        handleSplitConfirm={fileHandler.handleSplitConfirm}
        handleZipKeepSeparate={fileHandler.handleZipKeepSeparate}
        handleZipMergeAndSplit={fileHandler.handleZipMergeAndSplit}
        handleRegenerateCover={async (info) => {
            const { createCoverPrompt, generateCoverImage, addTextToCover } = await import('./services/workflows/analyzer');
            const prompt = await createCoverPrompt(info, info.summary || "");
            const baseCover = await generateCoverImage(prompt);
            if (baseCover) {
                const finalCover = await addTextToCover(baseCover, info.title, info.author);
                core.setCoverImage(finalCover);
                ui.addToast("Tạo ảnh bìa thành công!", "success");
                return finalCover;
            } else {
                ui.addToast("Tạo ảnh bìa thất bại.", "error");
                return null;
            }
        }}
        handleEpubConfirm={async (updatedInfo, updatedCover) => {
            appHandlers.handleRemoveJunk('all');
            appHandlers.handleManualCleanup('all');
            await fileHandler.performEpubGeneration(updatedInfo, updatedCover);
        }}
        
        handleConfirmStart={(tier) => { ui.setShowStartOptions(false); engine.setTranslationTier(tier); engine.executeProcessing(); }}
        handleRetranslateConfirm={(keepOld, tier) => engine.handleRetranslateConfirm(Array.from(ui.selectedFiles), keepOld, tier)}
        
        handlePromptDesignerConfirm={automation.handlePromptDesignerConfirm}
        handleAutomationStart={automation.handleAutomationStart}
        handleAutomationStop={() => { automation.stopAutomation(); engine.stopProcessing(); }} 
        resumeAutomationWithCooldown={automation.resumeAutomationWithCooldown}
        automationState={automation.automationState}
        
        // PASS NEW CONFIG PROPS
        automationInitialConfig={ui.automationInitialConfig} 
        
        handleNameAnalysis={appHandlers.handleNameAnalysis}
        nameAnalysisProgress={ui.nameAnalysisProgress}
        isAnalyzingNames={ui.isAnalyzingNames} 
        
        handleSmartStartRun={appHandlers.handleSmartStartRun}
        handleSkipSmartStart={() => { ui.setShowSmartStartModal(false); ui.setShowStartOptions(true); }}
        smartStartStep={ui.smartStartStep}
        autoOptimizePrompt={ui.autoOptimizePrompt}
        setAutoOptimizePrompt={ui.setAutoOptimizePrompt}
        
        saveEditor={(id, content) => { core.setFiles(prev => prev.map(f => f.id === id ? {...f, translatedContent: content, remainingRawCharCount: countForeignChars(content), status: FileStatus.COMPLETED} : f)); ui.setEditingFileId(null); }}
        autoSaveEditor={(id, content) => { core.setFiles(prev => prev.map(f => f.id === id ? {...f, translatedContent: content, remainingRawCharCount: countForeignChars(content)} : f)); }}
        addToast={ui.addToast}
        handleFindReplace={appHandlers.handleFindReplace}
        
        isSmartAutoMode={engine.isSmartAutoMode}
        selectedTemplateKey="" setSelectedTemplateKey={() => {}}
        handleFindReplaceInFile={appHandlers.handleFindReplaceInFile}
        
        // IMPLEMENTED HANDLERS (New)
      />

      {/* Database Load Error Overlay */}
      {core.loadError && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-8 text-center border border-rose-200 dark:border-rose-900/50">
            <div className="w-16 h-16 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-4">Lỗi Kết Nối Bộ Nhớ</h2>
            <p className="text-slate-600 dark:text-slate-400 mb-8 leading-relaxed">
              Ứng dụng không thể kết nối với cơ sở dữ liệu trình duyệt (IndexedDB). Điều này thường xảy ra do trình duyệt đang khóa dữ liệu hoặc bộ nhớ bị đầy.
              <br /><br />
              <span className="font-bold text-rose-500">Vui lòng tải lại trang (F5) hoặc đóng bớt các tab đang mở để khắc phục.</span>
            </p>
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-indigo-200 dark:shadow-none"
            >
              Tải Lại Trang Ngay
            </button>
          </div>
        </div>
      )}

      <MainUI 
        activeTab={ui.activeTab}
        setActiveTab={ui.setActiveTab}
        files={core.files}
        stats={stats}
        progressPercentage={progressPercentage}
        storyInfo={core.storyInfo}
        setStoryInfo={core.setStoryInfo}
        setStoryInfoSafe={core.setStoryInfo}
        setFilesSafe={core.setFiles}
        setCoverImage={core.setCoverImage}
        
        showSettings={ui.showSettings}
        setShowSettings={ui.setShowSettings}
        showLogs={ui.showLogs}
        setShowLogs={ui.setShowLogs}
        systemLogs={ui.systemLogs}
        hasLogErrors={ui.hasLogErrors}
        isDragging={ui.isDragging}
        
        isAutoSaving={core.isAutoSaving}
        lastSaved={core.lastSaved}
        
        enabledModels={core.enabledModels}
        toggleModel={(id) => core.setEnabledModels(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id])}
        modelConfigs={core.modelConfigs}
        
        // --- PASS REAL MODEL USAGES HERE ---
        modelUsages={core.modelUsages} 
        
        handleManualResetQuota={() => {
            quotaManager.clearUsage();
            ui.addToast("Đã reset sử dụng API API Quota.", "success");
        }}
        handleTestModel={appHandlers.handleTestModel} // Pass real implementation
        testingModelId={ui.testingModelId} // Pass state
        
        batchLimits={core.batchLimits}
        setBatchLimits={core.setBatchLimits}
        ratioLimits={core.ratioLimits}
        setRatioLimits={core.setRatioLimits}
        
        isDarkMode={ui.isDarkMode}
        toggleDarkMode={ui.toggleDarkMode}
        
        // Concurrency
        concurrency={core.concurrency}
        setConcurrency={core.setConcurrency}
        
        // Creative
        creativeState={core.creativeState}
        setCreativeState={core.setCreativeState}

        // SinoVietnamese
        sinoVietnameseState={core.sinoVietnameseState}
        setSinoVietnameseState={core.setSinoVietnameseState}

        // FixError
        fixErrorState={core.fixErrorState}
        setFixErrorState={core.setFixErrorState}

        // Dashboard
        coverPreviewUrl={ui.coverPreviewUrl}
        handleCoverUpload={(e) => {
            const file = e.target.files?.[0];
            if (file) {
                core.setCoverImage(file);
                ui.addToast("Đã tải lên ảnh bìa", "success");
            }
            e.target.value = '';
        }}
        handleAutoAnalyze={automation.handleAutoAnalyze}
        handleRefineSummary={appHandlers.handleRefineSummary}
        isAutoAnalyzing={ui.isAutoAnalyzing}
        autoAnalyzeStatus={ui.autoAnalyzeStatus}
        quickInput={ui.quickInput}
        setQuickInput={ui.setQuickInput}
        handleQuickParse={appHandlers.handleQuickParse}
        handleRegenerateCover={() => { 
             ui.addToast("Tính năng tạo ảnh bìa đang bảo trì.", "info");
        }}
        isGeneratingCover={ui.isGeneratingCover}
        handleBackup={fileHandler.handleBackup}
        handleRestore={fileHandler.handleRestore}
        requestResetApp={appHandlers.requestResetApp}
        
        // Knowledge
        handleContextDownload={() => downloadTextFile("Context.txt", core.storyInfo.contextNotes || "")}
        handleContextFileUpload={appHandlers.handleContextFileUpload} // Pass real handler
        setShowContextBuilder={ui.setShowContextBuilder}
        setShowNameAnalysisModal={ui.setShowNameAnalysisModal}
        isAnalyzingNames={ui.isAnalyzingNames}
        handleRefineContext={appHandlers.handleRefineContext}
        isRefiningContext={ui.isRefiningContext}
        setShowSmartStartModal={ui.setShowSmartStartModal}
        viewOriginalPrompt={ui.viewOriginalPrompt}
        setViewOriginalPrompt={ui.setViewOriginalPrompt}
        handlePromptUpload={appHandlers.handlePromptUpload} // Pass real handler
        resetPrompt={() => core.setPromptTemplate(generateBasePrompt(core.storyInfo.genres, core.storyInfo.worldSetting || []))}
        promptTemplate={core.promptTemplate}
        setPromptTemplate={core.setPromptTemplate}
        systemInstruction={core.systemInstruction}
        setSystemInstruction={core.setSystemInstruction}
        handleOptimizePrompt={() => ui.setShowPromptDesigner(true)}
        isOptimizingPrompt={ui.isOptimizingPrompt}
        handleDictionaryDownload={() => downloadTextFile("Dictionary.txt", core.additionalDictionary)}
        handleDictionaryUpload={appHandlers.handleDictionaryUpload} // Pass real handler
        dictTab={ui.dictTab}
        setDictTab={ui.setDictTab}
        additionalDictionary={core.additionalDictionary}
        setAdditionalDictionary={core.setAdditionalDictionary}
        setShowPromptDesigner={ui.setShowPromptDesigner}
        
        // Workspace
        currentPage={ui.currentPage}
        setCurrentPage={ui.setCurrentPage}
        totalPages={totalPages}
        visibleFiles={visibleFiles} // Calculated locally
        selectedFiles={ui.selectedFiles}
        setSelectedFiles={ui.setSelectedFiles}
        handleSelectFile={appHandlers.handleSelectFile}
        handleManualFixSingle={engine.handleManualFixSingle}
        handleRescueCopy={appHandlers.handleRescueCopy}
        requestRetranslateSingle={(e, id) => { e.stopPropagation(); ui.setSelectedFiles(new Set([id])); ui.setShowRetranslateModal(true); }}
        openEditor={(f) => ui.setEditingFileId(f.id)}
        handleRemoveFile={appHandlers.handleRemoveFile}
        handleFileUpload={appHandlers.handleFileUpload}
        handleTranslatedFileUpload={appHandlers.handleTranslatedFileUpload}
        setShowPasteModal={ui.setShowPasteModal}
        selectAll={appHandlers.selectAll}
        rangeStart={ui.rangeStart}
        setRangeStart={ui.setRangeStart}
        rangeEnd={ui.rangeEnd}
        setRangeEnd={ui.setRangeEnd}
        handleRangeSelect={appHandlers.handleRangeSelect}
        setShowFindReplace={ui.setShowFindReplace}
        isProcessing={engine.isProcessing}
        isCustomFixing={engine.isCustomFixing}
        handleSmartFix={engine.handleSmartFix}
        
        showFilterPanel={ui.showFilterPanel}
        setShowFilterPanel={ui.setShowFilterPanel}
        filterModels={ui.filterModels}
        filterStatuses={ui.filterStatuses}
        toggleFilterModel={(k) => ui.setFilterModels(p => { const n = new Set(p); if(n.has(k)) n.delete(k); else n.add(k); return n; })}
        toggleFilterStatus={(k) => ui.setFilterStatuses(p => { const n = new Set(p); if(n.has(k)) n.delete(k); else n.add(k); return n; })}
        clearFilters={() => { ui.setFilterModels(new Set()); ui.setFilterStatuses(new Set()); }}
        
        handleScanJunk={fileHandler.handleScanJunk}
        handleRemoveDuplicates={fileHandler.handleRemoveDuplicates}
        handleRemoveImageTags={fileHandler.handleRemoveImageTags}
        handleAutoSplitChapters={fileHandler.handleAutoSplitChapters}
        handleFilterMismatchedRatio={appHandlers.handleFilterMismatchedRatio}
        handleManualCleanup={appHandlers.handleManualCleanup}
        handleRemoveJunk={appHandlers.handleRemoveJunk}
        handleTitleNormalization={engine.handleTitleNormalization}
        stopTitleNormalization={engine.stopTitleNormalization}
        isNormalizingTitles={engine.isNormalizingTitles}
        handleCustomErrorCorrection={engine.handleCustomErrorCorrection}
        handleAnalyzeCustomError={engine.handleAnalyzeCustomError}
        stopCustomFixing={engine.stopCustomFixing}
        setShowRetranslateModal={ui.setShowRetranslateModal}
        handleSmartDelete={appHandlers.handleSmartDelete} 
        requestDeleteAll={appHandlers.requestDeleteAll}
        
        handleDownloadRaw={fileHandler.handleDownloadRaw}
        handleDownloadTranslatedZip={fileHandler.handleDownloadTranslatedZip}
        handleDownloadMerged={fileHandler.handleDownloadMerged}
        handleExportDocx={fileHandler.handleExportDocx}
        handleMergeSelected={appHandlers.handleMergeSelected}
        handleDictionaryEnforce={appHandlers.handleDictionaryEnforce}
        handleDownloadSelected={appHandlers.handleDownloadSelected} // Pass real implementation
        handleSaveSelected={appHandlers.handleSaveSelected} // NEW
        handleDownloadEpub={() => ui.setShowEpubModal(true)}
        
        stopProcessing={() => { engine.stopProcessing(); automation.stopAutomation(); }}
        handleStartButton={() => { if(core.files.length > 0) ui.setShowStartOptions(true); }}
        
        setShowAutomationModal={ui.setShowAutomationModal}
        setShowRawDownloadModal={ui.setShowRawDownloadModal}
        automationState={automation.automationState}
        handleRetranslateConfirm={(keepOld, tier) => engine.handleRetranslateConfirm(Array.from(ui.selectedFiles), keepOld, tier)}
        
        // PASS NEW SETTER PROP
        setAutomationInitialConfig={ui.setAutomationInitialConfig}

        onShowChangelog={() => ui.setShowChangelog(true)}
        onShowIntro={() => setForceShowIntro(true)}
        startTime={engine.startTime}
        setStartTime={engine.setStartTime}
        endTime={engine.endTime}
        setEndTime={engine.setEndTime}
        addLog={ui.addLog}
        setShowGuide={ui.setShowGuide}
        selectedTemplateKey=""
        setSelectedTemplateKey={() => {}}
        addToast={ui.addToast}
        setConfirmModal={ui.setConfirmModal}
      />
    </div>
  );
};

export default App;
