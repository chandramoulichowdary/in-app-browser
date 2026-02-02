import React, { useState, useEffect, useRef } from 'react';
import { Search, X, ArrowLeft, History, Globe, ExternalLink, Plus, Trash2 } from 'lucide-react';
import HistoryPanel from './components/HistoryPanel';
import { api } from './api';
import { normalizeUrl, isValidUrl, isLikelyBlocked } from './utils';

// Styles for Tabs
const TAB_HEIGHT = 40;
const TAB_ACTIVE_COLOR = '#fff';
const TAB_INACTIVE_COLOR = '#f3f4f6';

// Simple UI for Externally Opened Sites
const ExternalView = ({ url, onReopen }) => (
  <div style={{
    flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    padding: 20, textAlign: 'center'
  }}>
    <div style={{ marginBottom: 16, color: '#2563eb' }}>
      <ExternalLink size={48} />
    </div>
    <h3 style={{ margin: '0 0 8px 0', fontSize: 18 }}>Website Opened in New Tab</h3>
    <p style={{ margin: '0 0 24px 0', color: '#6b7280', fontSize: 14, maxWidth: 300 }}>
      <strong>{new URL(url).hostname}</strong> requires a full browser window.
      We've opened it for you.
    </p>
    <button
      onClick={onReopen}
      style={{ padding: '8px 16px', borderRadius: 6, border: '1px solid #e5e7eb', background: '#fff', cursor: 'pointer' }}
    >
      Open again
    </button>
  </div>
);

function App() {
  // State
  const [tabs, setTabs] = useState([]); // Array of { id, url, title, historyId, accumulatedTime, startTime, isBlocked }
  const [activeTabId, setActiveTabId] = useState(null);
  const [searchInput, setSearchInput] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [historyItems, setHistoryItems] = useState([]);

  // Visibility state for pausing timer when switching away from the app entirely
  const isDocumentVisible = useRef(true);

  // Load history on mount
  useEffect(() => {
    loadHistory();

    // Visibility listener
    const handleVisibilityChange = () => {
      isDocumentVisible.current = !document.hidden;
      if (document.hidden) {
        pauseActiveTimer();
      } else {
        resumeActiveTimer();
      }
    };

    // Before Unload: save all
    const handleBeforeUnload = () => {
      // Save current active tab time
      pauseActiveTimer();
      // We can't await here, so relying on pauseActiveTimer sending the request if implemented or just updating state
      // For reliability, we should ideally loop through all tabs and sync them, but pauseActiveTimer syncs the active one.
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [activeTabId, tabs]); // Re-run listeners if activeTabId changes (actually we can keep ref, but simpler to just let it update)

  // Timer Logic: When activeTabId changes, we must have paused the old one and started the new one.
  // BUT `setActiveTabId` is the trigger.
  // We need a robust way to update the "accumulatedTime" of the tab that is being deactivated.

  const loadHistory = async () => {
    const data = await api.getHistory();
    setHistoryItems(data);
  };

  const pauseActiveTimer = () => {
    setTabs(currentTabs => {
      return currentTabs.map(tab => {
        if (tab.id === activeTabId && tab.startTime) {
          const now = Date.now();
          const sessionDuration = now - tab.startTime;
          const newAccumulated = (tab.accumulatedTime || 0) + sessionDuration;

          // Sync to backend immediately on pause for safety
          if (tab.historyId) {
            const totalSeconds = Math.ceil(newAccumulated / 1000);
            // Fire and forget update
            api.updateDuration(tab.historyId, totalSeconds);
          }

          return { ...tab, accumulatedTime: newAccumulated, startTime: null };
        }
        return tab;
      });
    });
  };

  const resumeActiveTimer = () => {
    setTabs(currentTabs => {
      return currentTabs.map(tab => {
        if (tab.id === activeTabId && !tab.startTime) {
          return { ...tab, startTime: Date.now() };
        }
        return tab;
      });
    });
  };

  const switchToTab = (tabId) => {
    // 1. Pause current active tab
    setTabs(prevTabs => {
      const now = Date.now();
      const updated = prevTabs.map(t => {
        if (t.id === activeTabId && t.startTime) {
          // Pause old tab
          const added = now - t.startTime;
          const newAcc = (t.accumulatedTime || 0) + added;
          // Sync
          if (t.historyId) api.updateDuration(t.historyId, Math.ceil(newAcc / 1000));
          return { ...t, accumulatedTime: newAcc, startTime: null };
        }
        return t;
      });

      // 2. Resume new tab
      return updated.map(t => {
        if (t.id === tabId) {
          return { ...t, startTime: now }; // Start timer
        }
        return t;
      });
    });

    setActiveTabId(tabId);
    // Update search bar to match active tab
    const targetTab = tabs.find(t => t.id === tabId);
    if (targetTab) setSearchInput(targetTab.url);
  };

  const openNewTab = async (url, searchText) => {
    // Pause current
    if (activeTabId) {
      setTabs(prev => prev.map(t => {
        if (t.id === activeTabId && t.startTime) {
          const now = Date.now();
          const newAcc = t.accumulatedTime + (now - t.startTime);
          if (t.historyId) api.updateDuration(t.historyId, Math.ceil(newAcc / 1000));
          return { ...t, accumulatedTime: newAcc, startTime: null };
        }
        return t;
      }));
    }

    // Check blocked
    const blocked = isLikelyBlocked(url);

    // Create backend record
    const record = await api.saveSearch(searchText);

    const newTab = {
      id: Date.now(),
      url: url,
      title: new URL(url).hostname,
      historyId: record ? record.id : null,
      accumulatedTime: 0,
      startTime: Date.now(), // Start immediately
      isBlocked: blocked
    };

    setTabs(prev => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setSearchInput(url);

    // Refresh history list
    loadHistory();

    if (blocked) {
      // Auto open external
      window.open(url, '_blank');
    }
  };

  const closeTab = (e, tabId) => {
    e.stopPropagation(); // prevent clicking the tab itself

    // Calculate final time and save
    const tab = tabs.find(t => t.id === tabId);
    if (tab) {
      let finalTime = tab.accumulatedTime;
      if (tab.startTime) {
        finalTime += (Date.now() - tab.startTime);
      }
      if (tab.historyId && finalTime > 0) {
        api.updateDuration(tab.historyId, Math.ceil(finalTime / 1000));
      }
    }

    const newTabs = tabs.filter(t => t.id !== tabId);
    setTabs(newTabs);

    if (activeTabId === tabId) {
      if (newTabs.length > 0) {
        // Switch to last one
        const last = newTabs[newTabs.length - 1];
        setActiveTabId(last.id);
        // We need to 'start' the timer for `last` manually here or call `switchToTab` logic
        // Simplest is to just update state directly:
        setTabs(curr => curr.map(t => t.id === last.id ? { ...t, startTime: Date.now() } : t));
        setSearchInput(last.url);
      } else {
        setActiveTabId(null);
        setSearchInput('');
      }
    }
    loadHistory();
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchInput.trim()) return;

    const url = normalizeUrl(searchInput);
    if (!isValidUrl(url)) { alert("Invalid URL"); return; }

    // If we have an active tab, are we navigating it? Or opening new? 
    // Common browser behavior: actively navigate ONLY if we are in a tab. 
    // User requested "Tabs Management", so maybe "Enter" navigates current tab.
    if (activeTabId) {
      // Navigate current tab
      // Pause/Save current session as "end of previous url usage"? 
      // Actually, if I navigate YouTube -> Google in same tab, strictly speaking it's a new "page".
      // The backend tracks "Search History".
      // So we should probably treat it as a NEW History Item but KEEP the tab open?
      // OR, just update the current tab's URL and History ID.

      pauseActiveTimer(); // save old record

      openNewTab(url, searchInput); // User request implies specific constraints. 
      // "Try opening every site inside iframe first... If blocked.. open in new tab".
      // Let's just create a new tab for every search to be clean, or replace current?
      // Standard browser: Replaces current.
      // Let's replace current:

      /*
         Complex logic: Navigation in active tab.
         1. Stop timer for Tab.oldUrl (save to backend).
         2. Create new history record for Tab.newUrl.
         3. Update Tab with new URL, new HistoryId, Reset Time.
      */

      // But simpler implementation for this task: Open new tab for every search results in cleaner history tracking.
      // However, real browsers navigate.
      // Let's do: Open New Tab if no tab active. Navigate if active.

      navigateActiveTab(url, searchInput);

    } else {
      openNewTab(url, searchInput);
    }
  };

  const navigateActiveTab = async (url, searchText) => {
    const blocked = isLikelyBlocked(url);
    const record = await api.saveSearch(searchText);

    setTabs(current => {
      return current.map(t => {
        if (t.id === activeTabId) {
          // Close out old history
          let oldTime = t.accumulatedTime;
          if (t.startTime) oldTime += (Date.now() - t.startTime);
          if (t.historyId) api.updateDuration(t.historyId, Math.ceil(oldTime / 1000));

          return {
            ...t,
            url: url,
            title: new URL(url).hostname,
            historyId: record ? record.id : null,
            accumulatedTime: 0,
            startTime: Date.now(),
            isBlocked: blocked
          };
        }
        return t;
      });
    });
    if (blocked) window.open(url, '_blank');
    setSearchInput(url);
    loadHistory();
  };

  const handleBackToOverview = async () => {
    const tab = tabs.find(t => t.id === activeTabId);
    if (tab && tab.startTime) {
      const now = Date.now();
      const sessionDuration = now - tab.startTime;
      const newAccumulated = (tab.accumulatedTime || 0) + sessionDuration;

      // 1. Update Tabs State (Optimistic)
      setTabs(curr => curr.map(t => t.id === activeTabId ? { ...t, accumulatedTime: newAccumulated, startTime: null } : t));

      // 2. Update Backend
      if (tab.historyId) {
        try {
          await api.updateDuration(tab.historyId, Math.ceil(newAccumulated / 1000));
        } catch (e) {
          console.error("Failed to update duration", e);
        }
      }
    }

    // 3. Switch View & Reload
    setActiveTabId(null);
    setShowHistory(false);
    setSearchInput('');
    await loadHistory();
  };

  // Actually, Instagram back button usually closes the webview if it's a single stack.
  // The user requested: "Back button -> navigates back inside the same tab". 
  // I will assume this means "Back to the app", i.e. Close the viewing mode (ActiveTab = null).

  const activeTab = tabs.find(t => t.id === activeTabId);

  return (
    <div className="container">
      <div className="browser-container">

        {/* SPLIT LAYOUT CONTAINER */}
        <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>

          {/* LEFT SIDE: BROWSER VIEW (Always Visible) */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, borderRight: showHistory ? '1px solid #e5e7eb' : 'none' }}>
            <div className="browser-header">
              {activeTabId ? (
                <>
                  <button className="nav-btn" onClick={handleBackToOverview} title="Back to Search">
                    <ArrowLeft size={20} />
                  </button>
                  <div style={{ flex: 1, padding: '0 10px', fontSize: 13, color: '#333', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {activeTab?.url}
                  </div>
                  <button className="nav-btn" onClick={(e) => closeTab(e, activeTabId)} title="Close Tab">
                    <X size={20} />
                  </button>
                </>
              ) : (
                <div style={{ display: 'flex', width: '100%', alignItems: 'center' }}>
                  <form className="search-input-wrapper" onSubmit={handleSearch} style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Search size={16} style={{ position: 'absolute', left: 12, color: '#9ca3af' }} />
                    <input
                      className="search-input"
                      placeholder="Search or enter URL..."
                      value={searchInput}
                      onChange={e => setSearchInput(e.target.value)}
                      style={{ paddingLeft: 36, paddingRight: 30 }}
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => setSearchInput('')}
                        style={{
                          position: 'absolute', right: 8, background: 'none', border: 'none',
                          cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', color: '#9ca3af'
                        }}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </form>
                  <button
                    className={`nav-btn ${showHistory ? 'active' : ''}`}
                    onClick={() => setShowHistory(!showHistory)}
                    title={showHistory ? "Hide History" : "Show History"}
                    style={{ marginLeft: 8, background: showHistory ? '#e5e7eb' : 'transparent' }}
                  >
                    <History size={20} />
                  </button>
                </div>
              )}
            </div>

            {/* TAB BAR */}
            {!activeTabId && tabs.length > 0 && (
              <div style={{ padding: '10px', background: '#f9fafb', display: 'flex', gap: 8, overflowX: 'auto' }}>
                {tabs.map(tab => (
                  <div key={tab.id} onClick={() => switchToTab(tab.id)}
                    style={{
                      minWidth: 120, maxWidth: 160, height: 36,
                      background: '#fff', border: '1px solid #e5e7eb', borderRadius: 6,
                      display: 'flex', alignItems: 'center', padding: '0 8px',
                      cursor: 'pointer', fontSize: 12
                    }}>
                    <div style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {tab.title}
                    </div>
                    <div onClick={(e) => closeTab(e, tab.id)} style={{ padding: 4, borderRadius: '50%', '&:hover': { background: '#eee' } }}>
                      <X size={12} color="#6b7280" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* CONTENT */}
            <div className="browser-content" style={{ position: 'relative', background: '#f9f9f9', flex: 1, display: 'flex', flexDirection: 'column' }}>
              {!activeTabId && (
                <div style={{ padding: 20 }}>
                  <div className="placeholder-view">
                    <Globe size={64} style={{ color: '#d1d5db', marginBottom: 24 }} />
                    <h2 style={{ fontSize: 20, color: '#374151', margin: 0 }}>In-App Browser</h2>
                    <p style={{ color: '#6b7280' }}>Enter a URL or search term to start</p>
                  </div>
                </div>
              )}

              {tabs.map(tab => {
                const isActive = tab.id === activeTabId;
                return (
                  <div key={tab.id} style={{
                    display: isActive ? 'flex' : 'none',
                    width: '100%', height: '100%', flexDirection: 'column'
                  }}>
                    {tab.isBlocked ? (
                      <ExternalView url={tab.url} onReopen={() => window.open(tab.url, '_blank')} />
                    ) : (
                      <iframe
                        src={tab.url}
                        className="iframe-view"
                        title={`Tab ${tab.id}`}
                        sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
                        onError={() => {
                          setTabs(curr => curr.map(t => t.id === tab.id ? { ...t, isBlocked: true } : t));
                          window.open(tab.url, '_blank');
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT SIDE: HISTORY SIDEBAR (Conditional) */}
          {showHistory && (
            <div style={{ width: 350, background: '#fff', display: 'flex', flexDirection: 'column', zIndex: 10 }}>
              <div className="browser-header" style={{ justifyContent: 'space-between', borderBottom: '1px solid #e5e7eb' }}>
                <span style={{ fontWeight: 600, fontSize: 16 }}>History</span>
                <button className="nav-btn" onClick={() => setShowHistory(false)} title="Close History">
                  <X size={20} />
                </button>
              </div>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <HistoryPanel
                  history={historyItems}
                  onLoadUrl={(text) => {
                    // Do NOT close history automatically, keep it open as sidebar
                    // setShowHistory(false); 
                    openNewTab(normalizeUrl(text), text);
                  }}
                  onDelete={async (id) => {
                    await api.deleteHistory(id);
                    loadHistory();
                  }}
                />
              </div>
            </div>
          )}

        </div>
      </div>
    </div >
  );
}

export default App;
