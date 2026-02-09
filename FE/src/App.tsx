import React, { useState, useRef, useCallback } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { AxiosError } from 'axios';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import './App.css';
import type { Highlight, MatchResult, ErrorResponse } from './types';
import { apiService } from './services/api';
import { PDF_CONFIG, MESSAGES, UI_CONFIG } from './constants';
import { truncateText, formatConfidence, isPdfFile } from './utils/helpers';
import { usePagination } from './hooks';

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = PDF_CONFIG.WORKER_SRC;

interface DocumentLoadSuccess {
    numPages: number;
}

const App: React.FC = () => {
    const [pdfFile, setPdfFile] = useState<File | null>(null);
    const [numPages, setNumPages] = useState<number | null>(null);
    const [highlights, setHighlights] = useState<Highlight[]>([]);
    const [selectedText, setSelectedText] = useState<string>('');
    const [relatedResults, setRelatedResults] = useState<MatchResult[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [activeHighlight, setActiveHighlight] = useState<number | null>(null);
    const [jumpTarget, setJumpTarget] = useState<MatchResult | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const pdfContainerRef = useRef<HTMLDivElement>(null);
    const charOffsetRef = useRef<number>(0);
    const lastPageRef = useRef<number>(-1);

    // Use pagination hook
    const {
        currentPage,
        nextPage,
        previousPage,
        goToPage,
        canGoNext,
        canGoPrevious,
    } = usePagination(numPages || 1);

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
        const file = event.target.files?.[0];
        if (file && isPdfFile(file)) {
            setPdfFile(file);
            setHighlights([]);
            setRelatedResults([]);
            goToPage(1);
        } else {
            alert(MESSAGES.INVALID_PDF);
        }
    };

    const onDocumentLoadSuccess = ({ numPages }: DocumentLoadSuccess): void => {
        setNumPages(numPages);
    };

    const handleTextSelection = (): void => {
        const selection = window.getSelection();
        const text = selection?.toString().trim();

        if (text && text.length > 0) {
            setSelectedText(text);
        }
    };

    const getSelectionOffsets = (): { startOffset: number; endOffset: number } => {
        const textLayer = pdfContainerRef.current?.querySelector('.textLayer');
        if (!textLayer) return { startOffset: -1, endOffset: -1 };

        // Build full page text from text layer spans in order
        const spans = Array.from(textLayer.querySelectorAll('span[role="presentation"]'));
        // const fullText = spans.map(s => s.textContent || '').join('');

        // Find the first occurrence of selectedText that matches the selection position
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) return { startOffset: -1, endOffset: -1 };

        const range = selection.getRangeAt(0);

        // Calculate character offset by walking through spans
        let charOffset = 0;
        let startOffset = -1;

        for (const span of spans) {
            if (range.intersectsNode(span)) {
                if (startOffset === -1) {
                    // First intersecting span — find exact start
                    // const spanText = span.textContent || '';
                    if (span.contains(range.startContainer) || span === range.startContainer) {
                        startOffset = charOffset + range.startOffset;
                    } else {
                        startOffset = charOffset;
                    }
                }
            }
            charOffset += (span.textContent || '').length;
        }

        if (startOffset === -1) return { startOffset: -1, endOffset: -1 };

        return { startOffset, endOffset: startOffset + selectedText.length };
    };

    const createHighlight = (): void => {
        if (selectedText) {
            const { startOffset, endOffset } = getSelectionOffsets();

            const newHighlight: Highlight = {
                id: Date.now(),
                text: selectedText,
                page: currentPage,
                timestamp: new Date().toISOString(),
                startOffset,
                endOffset,
            };

            setHighlights([...highlights, newHighlight]);
            setSelectedText('');
            window.getSelection()?.removeAllRanges();
        }
    };

    const findRelated = async (highlight: Highlight): Promise<void> => {
        if (!pdfFile) {
            alert(MESSAGES.NO_PDF);
            return;
        }

        setLoading(true);
        setActiveHighlight(highlight.id);
        setRelatedResults([]);

        try {
            const response = await apiService.findRelatedText(pdfFile, highlight.text);

            if (response.success) {
                setRelatedResults(response.results);
            }
        } catch (error) {
            console.error('Error finding related text:', error);

            const axiosError = error as AxiosError<ErrorResponse>;
            const errorMessage = axiosError.response?.data?.detail ||
                axiosError.response?.data?.error ||
                MESSAGES.ERROR_FINDING_RELATED;
            alert(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const jumpToResult = (result: MatchResult): void => {
        goToPage(result.page_number);
        setJumpTarget(result);

        // Clear jump target after animation
        setTimeout(() => {
            setJumpTarget(null);
        }, UI_CONFIG.JUMP_INDICATOR_DURATION);
    };

    const removeHighlight = (id: number): void => {
        setHighlights(highlights.filter(h => h.id !== id));
        if (activeHighlight === id) {
            setActiveHighlight(null);
            setRelatedResults([]);
        }
    };

    const handleUploadClick = (): void => {
        fileInputRef.current?.click();
    };

    const cancelSelection = (): void => {
        setSelectedText('');
    };

    const escapeRegex = (str: string): string => {
        return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    };

    const escapeHtml = (str: string): string => {
        return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    };

    const customTextRenderer = useCallback(({ str, pageNumber, itemIndex }: { str: string; pageNumber: number; itemIndex: number }) => {
        // Reset character offset counter when a new page starts (itemIndex resets to 0)
        if (pageNumber !== lastPageRef.current || itemIndex === 0) {
            charOffsetRef.current = 0;
            lastPageRef.current = pageNumber;
        }

        const itemStart = charOffsetRef.current;
        const itemEnd = itemStart + str.length;
        charOffsetRef.current = itemEnd;

        // Check user-created highlights — match by character offset range
        const pageHighlights = highlights.filter(h => h.page === pageNumber && h.startOffset >= 0);
        for (const highlight of pageHighlights) {
            const overlapStart = Math.max(itemStart, highlight.startOffset);
            const overlapEnd = Math.min(itemEnd, highlight.endOffset);

            if (overlapStart < overlapEnd) {
                // This text item overlaps with the highlight range
                const before = escapeHtml(str.substring(0, overlapStart - itemStart));
                const marked = escapeHtml(str.substring(overlapStart - itemStart, overlapEnd - itemStart));
                const after = escapeHtml(str.substring(overlapEnd - itemStart));
                return `${before}<mark class="pdf-highlight">${marked}</mark>${after}`;
            }
        }

        // Highlight jump target match on this page
        if (jumpTarget && jumpTarget.page_number === pageNumber) {
            const escaped = escapeRegex(jumpTarget.full_match);
            const regex = new RegExp(`(${escaped})`, 'gi');
            const replaced = str.replace(regex, '<mark class="pdf-jump-highlight">$1</mark>');
            if (replaced !== str) return replaced;
        }

        return str;
    }, [highlights, jumpTarget]);

    return (
        <div className="App">
            <header className="app-header">
                <h1>PDF Highlighter & Related Text Finder</h1>
                <div className="file-upload">
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept=".pdf"
                        style={{ display: 'none' }}
                        aria-label="Upload PDF file"
                    />
                    <button onClick={handleUploadClick}>
                        Upload PDF
                    </button>
                    {pdfFile && <span className="file-name">{pdfFile.name}</span>}
                </div>
            </header>

            <div className="main-container">
                {/* Highlights Panel */}
                <div className="side-panel highlights-panel">
                    <h2>Highlights ({highlights.length})</h2>
                    <div className="highlights-list">
                        {highlights.length === 0 ? (
                            <p className="empty-state">{MESSAGES.NO_HIGHLIGHTS}</p>
                        ) : (
                            highlights.map((highlight) => (
                                <div
                                    key={highlight.id}
                                    className={`highlight-item ${activeHighlight === highlight.id ? 'active' : ''}`}
                                >
                                    <div className="highlight-header">
                                        <span className="page-badge">Page {highlight.page}</span>
                                        <button
                                            className="remove-btn"
                                            onClick={() => removeHighlight(highlight.id)}
                                            title="Remove highlight"
                                            aria-label="Remove highlight"
                                        >
                                            ×
                                        </button>
                                    </div>
                                    <p className="highlight-text">{highlight.text}</p>
                                    <button
                                        className="find-related-btn"
                                        onClick={() => findRelated(highlight)}
                                        disabled={loading && activeHighlight === highlight.id}
                                        aria-label="Find related text"
                                    >
                                        {loading && activeHighlight === highlight.id ? MESSAGES.SEARCHING.replace('...', '') : 'Find Related'}
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* PDF Viewer */}
                <div className="pdf-container" ref={pdfContainerRef}>
                    {pdfFile ? (
                        <>
                            <div className="pdf-controls">
                                <button
                                    onClick={previousPage}
                                    disabled={!canGoPrevious}
                                    aria-label="Previous page"
                                >
                                    Previous
                                </button>
                                <span className="page-info">
                  Page {currentPage} of {numPages || '?'}
                </span>
                                <button
                                    onClick={nextPage}
                                    disabled={!canGoNext}
                                    aria-label="Next page"
                                >
                                    Next
                                </button>
                            </div>

                            <div className="pdf-viewer" onMouseUp={handleTextSelection}>
                                <Document
                                    file={pdfFile}
                                    onLoadSuccess={onDocumentLoadSuccess}
                                    loading={<div className="loading">{MESSAGES.LOADING_PDF}</div>}
                                >
                                    <Page
                                        pageNumber={currentPage}
                                        renderTextLayer={true}
                                        renderAnnotationLayer={true}
                                        className={jumpTarget ? 'jump-animation' : ''}
                                        customTextRenderer={customTextRenderer}
                                    />
                                </Document>

                                {jumpTarget && jumpTarget.page_number === currentPage && (
                                    <div className="jump-indicator">
                                        <div className="jump-box">
                                            <p>Match found on this page</p>
                                            <small>{jumpTarget.snippet}</small>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {selectedText && (
                                <div className="selection-toolbar">
                                    <p>
                                        Selected: "{truncateText(selectedText, UI_CONFIG.MAX_SELECTION_PREVIEW)}"
                                    </p>
                                    <button onClick={createHighlight} aria-label="Create highlight">
                                        Create Highlight
                                    </button>
                                    <button onClick={cancelSelection}>Cancel</button>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="empty-state-large">
                            <h2>No PDF loaded</h2>
                            <p>Click "Upload PDF" to get started</p>
                        </div>
                    )}
                </div>

                {/* Related Results Panel */}
                <div className="side-panel results-panel">
                    <h2>Related Text</h2>
                    <div className="results-list">
                        {loading ? (
                            <div className="loading-state">
                                <div className="spinner"></div>
                                <p>{MESSAGES.SEARCHING}</p>
                            </div>
                        ) : relatedResults.length === 0 ? (
                            <p className="empty-state">
                                {activeHighlight ? MESSAGES.NO_RESULTS : MESSAGES.NO_ACTIVE_SEARCH}
                            </p>
                        ) : (
                            relatedResults.map((result, index) => (
                                <div key={index} className="result-item">
                                    <div className="result-header">
                                        <span className="page-badge">Page {result.page_number}</span>
                                        {result.confidence && (
                                            <span className="confidence-badge">
                        {formatConfidence(result.confidence)} match
                      </span>
                                        )}
                                    </div>
                                    <p className="result-snippet">{result.snippet}</p>
                                    <button
                                        className="jump-btn"
                                        onClick={() => jumpToResult(result)}
                                        aria-label="Jump to location in PDF"
                                    >
                                        Jump to Location
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default App;
