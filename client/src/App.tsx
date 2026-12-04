import React, { useState, useRef } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { Copy, Check, Send, AlertCircle, Database } from 'lucide-react';

interface QueryResultPayload {
  intent: string;
  datasetUsed: string;
  summary: string;
  visualizations: Array<'text' | 'kpi' | 'table' | 'bar' | 'line'>;
  kpi?: { label: string; value: string; subtext?: string };
  columns: string[];
  rows: Array<Record<string, string | number>>;
  chartConfig?: {
    type: 'bar' | 'line';
    xKey: string;
    yKeys: string[];
  };
}

interface ChatMessage {
  id: string;
  question: string;
  result?: QueryResultPayload;
  error?: string;
  suggestedQuestion?: string;
}

const SAMPLE_QUESTIONS = [
  'Show monthly onboarding applications by customer segment.',
  'Which branches have the highest rejection rate?',
  'Compare retail and SME onboarding volumes.',
  'Show the top five customers by transaction value.',
];

export function App() {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyError, setCopyError] = useState('');
  const chartRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const markCopied = (key: string) => {
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((current) => current === key ? null : current), 1800);
  };

  const copyText = async (text: string, key: string) => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(text);
      markCopied(key);
    } catch {
      setCopyError('Clipboard access failed. Check your browser permissions or select and copy the text manually.');
    }
  };

  const copyChartAsImage = async (msgId: string, key: string) => {
    const container = chartRefs.current[msgId];
    const svg = container?.querySelector('svg');
    if (!svg) {
      setCopyError('The chart is still loading. Try copying it again.');
      return;
    }
    setCopyError('');

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svg);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = svg.clientWidth || 640;
      canvas.height = svg.clientHeight || 300;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(async (blob) => {
          if (blob && navigator.clipboard?.write && 'ClipboardItem' in window) {
            try {
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
              markCopied(key);
              return;
            } catch {
              // Some browsers support text writes but reject image writes.
            }
          }
          await copyText(svgString, key);
        });
      } else {
        void copyText(svgString, key);
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      void copyText(svgString, key);
    };
    img.src = url;
  };

  const handleSubmit = async (e: React.FormEvent, overrideQuestion?: string) => {
    e.preventDefault();
    const textToAsk = (overrideQuestion ?? question).trim();
    if (!textToAsk || loading) return;

    setLoading(true);
    if (!overrideQuestion) setQuestion('');

    const id = crypto.randomUUID();
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/api/ask`, {
        signal: AbortSignal.timeout(15000),
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: textToAsk }),
      });
      const data = await res.json();

      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id,
            question: textToAsk,
            error: data?.error?.message || 'Request failed.',
            suggestedQuestion: data?.error?.suggestedQuestion,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id, question: textToAsk, result: data.result as QueryResultPayload },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id, question: textToAsk, error: 'The analytics API did not respond. Check that the server is running and try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 960, margin: '0 auto', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
      <header style={{ marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 24 }}>Conversational Data Analyst</h1>
        <p style={{ margin: '6px 0 0', color: '#4b5563' }}>
          Ask about onboarding, branches, customers, or transactions in English, Hindi, or Hinglish.
        </p>
      </header>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {SAMPLE_QUESTIONS.map((sample) => (
          <button
            key={sample}
            type="button"
            onClick={(e) => handleSubmit(e, sample)}
            style={{
              padding: '6px 12px',
              borderRadius: 999,
              border: '1px solid #d1d5db',
              background: '#f9fafb',
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            {sample}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, marginBottom: 24 }}>
        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, background: '#fff' }}
          >
            <div style={{ fontWeight: 600, marginBottom: 10 }}>Q: {msg.question}</div>

            {msg.error ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#b91c1c' }}>
                <AlertCircle size={18} />
                <div>
                  <div role="alert">{msg.error}</div>
                  {msg.suggestedQuestion && (
                    <div>
                      Try asking{' '}
                      <button type="button" disabled={loading} onClick={(event) => handleSubmit(event, msg.suggestedQuestion)}>
                        {msg.suggestedQuestion}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : msg.result ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#6b7280' }}>
                  <Database size={14} />
                  <span>Dataset: {msg.result.datasetUsed}</span>
                </div>

                {/* Textual answer + copy */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <p style={{ margin: 0, lineHeight: 1.5 }}>{msg.result.summary}</p>
                  <button
                    type="button"
                    onClick={() => copyText(msg.result!.summary, `${msg.id}-ans`)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', cursor: 'pointer' }}
                  >
                    {copiedKey === `${msg.id}-ans` ? <Check size={14} /> : <Copy size={14} />}
                    <span>Copy Answer</span>
                  </button>
                </div>

                {/* KPI card */}
                {msg.result.kpi && (
                  <div style={{ border: '1px solid #dbeafe', background: '#eff6ff', borderRadius: 8, padding: 12, maxWidth: 280 }}>
                    <div style={{ fontSize: 12, color: '#1e40af' }}>{msg.result.kpi.label}</div>
                    <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{msg.result.kpi.value}</div>
                    {msg.result.kpi.subtext && (
                      <div style={{ fontSize: 12, color: '#3b82f6', marginTop: 2 }}>{msg.result.kpi.subtext}</div>
                    )}
                  </div>
                )}

                {/* Bar or Line chart */}
                {msg.result.chartConfig && msg.result.rows.length > 0 && (
                  <div style={{ overflowX: 'auto' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
                      <button
                        type="button"
                        onClick={() => copyChartAsImage(msg.id, `${msg.id}-chart`)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', cursor: 'pointer' }}
                      >
                        {copiedKey === `${msg.id}-chart` ? <Check size={14} /> : <Copy size={14} />}
                        <span>Copy Chart</span>
                      </button>
                    </div>
                    <div
                      ref={(el) => {
                        chartRefs.current[msg.id] = el;
                      }}
                      style={{ width: '100%', height: 260 }}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        {msg.result.chartConfig.type === 'line' ? (
                          <LineChart data={msg.result.rows}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey={msg.result.chartConfig.xKey} />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            {msg.result.chartConfig.yKeys.map((key, idx) => (
                              <Line
                                key={key}
                                type="monotone"
                                dataKey={key}
                                stroke={idx === 0 ? '#2563eb' : '#16a34a'}
                                strokeWidth={2}
                              />
                            ))}
                          </LineChart>
                        ) : (
                          <BarChart data={msg.result.rows}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey={msg.result.chartConfig.xKey} />
                            <YAxis />
                            <Tooltip />
                            <Legend />
                            {msg.result.chartConfig.yKeys.map((key, idx) => (
                              <Bar key={key} dataKey={key} fill={idx === 0 ? '#2563eb' : '#16a34a'} />
                            ))}
                          </BarChart>
                        )}
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {/* Table + copy data */}
                {msg.result.rows.length > 0 && (
                  <div style={{ overflowX: 'auto' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 6 }}>
                      <button
                        type="button"
                        onClick={() => copyText(JSON.stringify(msg.result!.rows, null, 2), `${msg.id}-data`)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', cursor: 'pointer' }}
                      >
                        {copiedKey === `${msg.id}-data` ? <Check size={14} /> : <Copy size={14} />}
                        <span>Copy Data (JSON)</span>
                      </button>
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                      <thead>
                        <tr>
                          {msg.result.columns.map((col) => (
                            <th
                              key={col}
                              style={{ textAlign: 'left', borderBottom: '2px solid #e5e7eb', padding: 8 }}
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {msg.result.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {msg.result!.columns.map((col) => (
                              <td key={col} style={{ borderBottom: '1px solid #f3f4f6', padding: 8 }}>
                                {row[col]}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {copyError && <p role="alert">{copyError}</p>}
      <form onSubmit={(e) => handleSubmit(e)} style={{ display: 'flex', gap: 10 }}>
        <input
          type="text"
          aria-label="Banking analytics question"
          maxLength={300}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a banking data question..."
          style={{ flex: 1, padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db', fontSize: 15 }}
        />
        <button
          type="submit"
          disabled={loading}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '10px 18px',
            borderRadius: 8,
            border: 'none',
            background: '#2563eb',
            color: '#fff',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          <Send size={16} />
          <span>{loading ? 'Analyzing...' : 'Ask'}</span>
        </button>
      </form>
    </div>
  );
}

export default App;
