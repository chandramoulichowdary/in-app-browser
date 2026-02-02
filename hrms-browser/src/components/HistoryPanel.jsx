import React, { useState } from 'react';
import { Clock, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatTime } from '../utils';

export default function HistoryPanel({ history, onLoadUrl }) {
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // Sort full history
    const sortedHistory = [...history].sort((a, b) => new Date(b.searchedAt) - new Date(a.searchedAt));

    const totalPages = Math.ceil(sortedHistory.length / itemsPerPage);
    const paginatedItems = sortedHistory.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

    if (sortedHistory.length === 0) {
        return (
            <div className="placeholder-view">
                <Clock size={48} style={{ opacity: 0.2, marginBottom: 16 }} />
                <p>No search history yet.</p>
            </div>
        );
    }

    return (
        <div className="history-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ margin: 0, fontSize: 18 }}>Activity History</h3>
                {totalPages > 1 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <button
                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                            disabled={currentPage === 1}
                            style={{
                                padding: 4, borderRadius: 4,
                                background: currentPage === 1 ? 'transparent' : '#f3f4f6',
                                border: 'none', cursor: currentPage === 1 ? 'default' : 'pointer',
                                color: currentPage === 1 ? '#e5e7eb' : '#374151'
                            }}
                        >
                            <ChevronLeft size={18} />
                        </button>
                        <button
                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                            disabled={currentPage === totalPages}
                            style={{
                                padding: 4, borderRadius: 4,
                                background: currentPage === totalPages ? 'transparent' : '#f3f4f6',
                                border: 'none', cursor: currentPage === totalPages ? 'default' : 'pointer',
                                color: currentPage === totalPages ? '#e5e7eb' : '#374151'
                            }}
                        >
                            <ChevronRight size={18} />
                        </button>
                    </div>
                )}
            </div>

            {paginatedItems.map((item) => (
                <div key={item.id} className="history-item">
                    <div className="history-info">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <a
                                href="#"
                                className="history-url"
                                style={{ flex: 1 }}
                                onClick={(e) => { e.preventDefault(); onLoadUrl(item.searchText); }}
                            >
                                {item.searchText}
                            </a>
                            <button
                                title="Open in New Tab"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    const url = item.searchText.startsWith('htt') ? item.searchText : `https://www.google.com/search?q=${encodeURIComponent(item.searchText)}`;
                                    window.open(url, '_blank');
                                }}
                                style={{
                                    background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#6b7280'
                                }}
                            >
                                <ExternalLink size={14} />
                            </button>
                        </div>
                        <div className="history-meta">
                            <span>{new Date(item.searchedAt).toLocaleString()}</span>
                            {item.usedTimeSeconds != null ? (
                                <span style={{ marginLeft: 10, color: '#2563eb', fontWeight: 600, background: '#eff6ff', padding: '2px 8px', borderRadius: 4, fontSize: '11px' }}>
                                    Duration: {formatTime(item.usedTimeSeconds)}
                                </span>
                            ) : (
                                <span style={{ marginLeft: 10, color: '#9ca3af', fontSize: '11px' }}>
                                    (No duration)
                                </span>
                            )}
                        </div>
                    </div>

                </div>
            ))}

        </div>
    );
}
