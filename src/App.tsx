import { useCallback, useEffect, useRef, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ResultCard } from './components/ResultCard';
import { SourceForm } from './components/SourceForm';
import { UsageGuide } from './components/UsageGuide';
import { parseReelSource } from './lib/timestampParser';
import type { ReelParseResult } from './lib/types';
import { SAMPLE_REEL_SOURCE } from './utils/sampleData';
import type {
  WorkerParseRequest,
  WorkerParseResponse,
} from './workers/parser.worker';

export function App() {
  const [source, setSource] = useState('');
  const [isSample, setIsSample] = useState(false);
  const [resultIsSample, setResultIsSample] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<ReelParseResult | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const resultSectionRef = useRef<HTMLDivElement | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const workerUnavailableRef = useRef(false);
  const requestIdRef = useRef(0);
  const pendingSampleRef = useRef(false);
  const pendingRequestRef = useRef<{ id: number; source: string } | null>(null);

  const finalizeResult = useCallback((parsed: ReelParseResult) => {
    pendingRequestRef.current = null;
    setResult(parsed);
    setResultIsSample(pendingSampleRef.current);
    setRuntimeError(null);
    setIsLoading(false);

    if (parsed.found && parsed.primary) {
      setStatusMessage(
        `Đã tìm thấy thông tin Reel. Ngày đăng ${parsed.primary.dateVN}, giờ đăng ${parsed.primary.timeVN}.`
      );
    } else if (parsed.error) {
      setStatusMessage(parsed.error.title);
    }

    // Gently bring result into view on smaller screens after paint
    window.requestAnimationFrame(() => {
      const el = resultSectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const isOutOfView = rect.top > window.innerHeight - 100 || rect.top < 0;
      if (isOutOfView) {
        const prefersReduced = window.matchMedia?.(
          '(prefers-reduced-motion: reduce)'
        ).matches;
        el.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
          block: 'nearest',
        });
      }
    });
  }, []);

  const runDirectFallback = useCallback(
    (reqId: number, raw: string) => {
      // Yield so browser paints loading spinner even on multi-MB pastes
      window.requestAnimationFrame(() => {
        window.setTimeout(() => {
          if (reqId !== requestIdRef.current) return;
          try {
            const parsed = parseReelSource(raw);
            finalizeResult(parsed);
          } catch (err) {
            pendingRequestRef.current = null;
            setIsLoading(false);
            setResult(null);
            setRuntimeError(
              err instanceof Error
                ? err.message
                : 'Không thể phân tích mã nguồn. Vui lòng thử lại.'
            );
            setStatusMessage('Đã xảy ra lỗi khi phân tích mã nguồn.');
          }
        }, 0);
      });
    },
    [finalizeResult]
  );

  // Initialize Web Worker once if supported
  useEffect(() => {
    if (typeof Worker === 'undefined') {
      workerUnavailableRef.current = true;
      return;
    }

    try {
      const worker = new Worker(
        new URL('./workers/parser.worker.ts', import.meta.url),
        { type: 'module' }
      );

      worker.onmessage = (event: MessageEvent<WorkerParseResponse>) => {
        const data = event.data;
        if (!data || data.id !== requestIdRef.current) return;

        if (data.ok) {
          finalizeResult(data.result);
        } else {
          pendingRequestRef.current = null;
          setIsLoading(false);
          setResult(null);
          setRuntimeError(data.error);
          setStatusMessage('Đã xảy ra lỗi khi phân tích mã nguồn.');
        }
      };

      worker.onerror = () => {
        workerUnavailableRef.current = true;
        worker.terminate();
        workerRef.current = null;
        const pending = pendingRequestRef.current;
        if (pending && pending.id === requestIdRef.current) {
          runDirectFallback(pending.id, pending.source);
        }
      };

      workerRef.current = worker;

      return () => {
        worker.terminate();
        workerRef.current = null;
      };
    } catch {
      workerUnavailableRef.current = true;
    }
  }, [finalizeResult, runDirectFallback]);

  const handleSourceChange = useCallback((value: string) => {
    setSource(value);
    setIsSample(false);
    setRuntimeError(null);
  }, []);

  const handleLoadSample = useCallback(() => {
    requestIdRef.current += 1;
    pendingRequestRef.current = null;
    setSource(SAMPLE_REEL_SOURCE);
    setIsSample(true);
    setResult(null);
    setRuntimeError(null);
    setIsLoading(false);
    setStatusMessage('Đã nạp dữ liệu mẫu. Nhấn KIỂM TRA NGÀY ĐĂNG để xem kết quả.');
    textareaRef.current?.focus();
  }, []);

  const handleSubmit = useCallback(() => {
    const raw = source;
    if (raw.trim().length === 0) return;

    const reqId = ++requestIdRef.current;
    pendingSampleRef.current = isSample;
    pendingRequestRef.current = { id: reqId, source: raw };
    setIsLoading(true);
    setRuntimeError(null);
    setStatusMessage('Đang phân tích mã nguồn...');

    const worker = workerRef.current;
    if (worker && !workerUnavailableRef.current) {
      try {
        const payload: WorkerParseRequest = { id: reqId, source: raw };
        worker.postMessage(payload);
        return;
      } catch {
        workerUnavailableRef.current = true;
      }
    }

    runDirectFallback(reqId, raw);
  }, [isSample, runDirectFallback, source]);

  const handleClear = useCallback(() => {
    requestIdRef.current += 1;
    pendingRequestRef.current = null;
    setSource('');
    setIsSample(false);
    setResultIsSample(false);
    setIsLoading(false);
    setResult(null);
    setRuntimeError(null);
    setStatusMessage('Đã xóa nội dung.');
    textareaRef.current?.focus();
  }, []);

  return (
    <div id="top" className="app-shell">
      <Header />

      <main className="main-content">
        <div className="container main-container">
          <section className="hero" aria-labelledby="page-title">
            <h1 id="page-title" className="hero__title">
              KIỂM TRA NGÀY ĐĂNG FACEBOOK REEL
            </h1>
            <p className="hero__subtitle">
              Dán mã nguồn Facebook Reel (Ctrl + U) vào ô bên dưới để tìm chính
              xác ngày và giờ đăng video.
            </p>
          </section>

          <SourceForm
            source={source}
            isSample={isSample}
            isLoading={isLoading}
            textareaRef={textareaRef}
            onSourceChange={handleSourceChange}
            onLoadSample={handleLoadSample}
            onSubmit={handleSubmit}
            onClear={handleClear}
          />

          <div
            className="visually-hidden"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {statusMessage}
          </div>

          <div ref={resultSectionRef} className="result-slot" aria-live="polite">
            {runtimeError && (
              <section
                className="card result-card result-card--error animate-reveal"
                aria-labelledby="runtime-error-heading"
              >
                <h2 id="runtime-error-heading" className="error-title">
                  Không thể hoàn tất phân tích
                </h2>
                <p className="error-message">{runtimeError}</p>
              </section>
            )}

            {!runtimeError && result && (
              <ResultCard result={result} isSample={resultIsSample} />
            )}
          </div>

          <UsageGuide />
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default App;
