import { useCallback, useEffect, useState } from 'react';
import {
  fetchBackendHealth,
  getApiBaseUrl,
  probeNotFoundError,
} from './services/api/healthService.js';

function App() {
  const apiBaseUrl = getApiBaseUrl();
  const [healthState, setHealthState] = useState({
    loading: true,
    httpStatus: null,
    data: null,
    error: null,
  });
  const [errorProbeState, setErrorProbeState] = useState({
    loading: false,
    result: null,
  });

  const checkHealth = useCallback(async (signal) => {
    setHealthState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await fetchBackendHealth(signal);
      setHealthState({
        loading: false,
        httpStatus: response.httpStatus,
        data: response.payload,
        error: null,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setHealthState({
        loading: false,
        httpStatus: err.httpStatus ?? null,
        data: err.payload ?? null,
        error: err.message,
      });
    }
  }, []);

  const verifyErrorHandling = useCallback(async () => {
    setErrorProbeState({ loading: true, result: null });
    try {
      await probeNotFoundError();
      setErrorProbeState({
        loading: false,
        result: { unexpectedSuccess: true },
      });
    } catch (err) {
      setErrorProbeState({
        loading: false,
        result: {
          httpStatus: err.httpStatus ?? 'Network Error',
          message: err.message,
          payload: err.payload ?? null,
        },
      });
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  const statusLabel = healthState.loading
    ? 'CHECKING'
    : healthState.data?.status === 'UP' && !healthState.error
      ? 'UP'
      : 'DOWN';

  const badgeClass =
    statusLabel === 'UP'
      ? 'badge badge-up'
      : statusLabel === 'CHECKING'
        ? 'badge badge-loading'
        : 'badge badge-down';

  return (
    <div className="page-shell">
      <header className="page-header">
        <h1>DriveEaze — Phase 0 Integration Check</h1>
        <p className="subtitle">
          Verifies frontend startup, backend API health, CORS, MySQL connectivity, and error
          handling.
        </p>
      </header>

      <main>
        <section className="status-card" aria-labelledby="health-heading">
          <div className="card-header">
            <h2 id="health-heading">Backend Health Status</h2>
            <span className={badgeClass} aria-live="polite">
              Status: {statusLabel}
            </span>
          </div>

          <dl className="detail-list">
            <dt>API Base URL</dt>
            <dd>
              <code>{apiBaseUrl}</code>
            </dd>
            <dt>Application</dt>
            <dd>{healthState.data?.application ?? 'Unavailable'}</dd>
            <dt>Database</dt>
            <dd>{healthState.data?.database ?? 'Unavailable'}</dd>
            <dt>HTTP Status</dt>
            <dd>{healthState.httpStatus ?? 'N/A'}</dd>
            <dt>Checked At</dt>
            <dd>{healthState.data?.timestamp ?? 'N/A'}</dd>
          </dl>

          <div className="button-group">
            <button
              type="button"
              className="action-button"
              onClick={() => checkHealth()}
              disabled={healthState.loading}
            >
              {healthState.loading ? 'Checking Backend...' : 'Refresh Health Check'}
            </button>
            <button
              type="button"
              className="action-button secondary"
              onClick={verifyErrorHandling}
              disabled={errorProbeState.loading}
            >
              {errorProbeState.loading ? 'Testing 404 Error...' : 'Test API Error Handling (404)'}
            </button>
          </div>

          {healthState.error && (
            <div className="alert-box" role="alert">
              <h3>Backend Connection Error</h3>
              <p>{healthState.error}</p>
            </div>
          )}

          {errorProbeState.result && (
            <div className="alert-box" role="status" aria-live="polite">
              <h3>Error Handling Probe Result (HTTP {errorProbeState.result.httpStatus})</h3>
              <p>{errorProbeState.result.message}</p>
              {errorProbeState.result.payload && (
                <pre className="code-block" tabIndex={0}>
                  <code>{JSON.stringify(errorProbeState.result.payload, null, 2)}</code>
                </pre>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
