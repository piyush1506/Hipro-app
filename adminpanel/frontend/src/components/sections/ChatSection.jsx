import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  RefreshCw,
  MessageCircle,
  ArrowLeft,
  PhoneCall,
  Send,
  CheckCheck,
  ExternalLink
} from 'lucide-react';

const THREAD_FILTER_OPTIONS = [
  { id: 'ALL', label: 'All Types' },
  { id: 'VENDOR', label: 'Vendors' },
  { id: 'REQUEST', label: 'Requests' },
  { id: 'BOOKING', label: 'Bookings' },
  { id: 'QUOTATION', label: 'Quotes' },
  { id: 'GENERAL', label: 'General' }
];

const QUICK_REPLIES = [
  'Hello! I am reviewing your request right now.',
  'Our senior engineer will visit your site tomorrow.',
  'Quotation has been prepared. Please review and approve.',
  'Thank you! Our materials and team have been dispatched.',
  'Can you please share photos or video of the affected area?'
];

function getContextBadge(thread) {
  if (thread.contextType === 'VENDOR') {
    return { label: 'Vendor Desk', className: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
  if (thread.bookingNumber) {
    return { label: `Booking #${thread.bookingNumber}`, className: 'bg-amber-50 text-amber-800 border-amber-200' };
  }
  if (thread.quoteNumber) {
    return { label: `Quote #${thread.quoteNumber}`, className: 'bg-blue-50 text-blue-700 border-blue-200' };
  }
  if (thread.requestNumber) {
    return { label: `Req #${thread.requestNumber}`, className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  return { label: thread.contextTag || 'Consultation', className: 'bg-slate-100 text-slate-700 border-slate-200' };
}

function formatMessageTime(timestamp) {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function ChatSection(props) {
  const API_BASE = props.API_BASE || '';
  const {
    chatThreads = [],
    activeThreadId = null,
    threadMessages = [],
    adminReplyText = '',
    socketConnected = false,
    socketRef,
    currentUserRole,
    showToastMsg,
    setChatThreads,
    setActiveThreadId,
    setThreadMessages,
    setAdminReplyText,
    onNavigateTo,
    setActiveTab,
    directBookings = [],
    setSelectedBookingForDrawer
  } = props;

  const [chatSearch, setChatSearch] = useState('');
  const [chatFilterType, setChatFilterType] = useState('ALL');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const chatMessagesEndRef = useRef(null);

  const navigateTo = (tabKey) => {
    if (onNavigateTo) {
      onNavigateTo(tabKey);
    } else if (setActiveTab) {
      setActiveTab(tabKey);
    }
  };

  useEffect(() => {
    chatMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages]);

  useEffect(() => {
    if (activeThreadId && socketRef?.current?.connected) {
      socketRef.current.emit('join_thread', activeThreadId);
    }
  }, [activeThreadId, socketRef]);

  const markThreadAsRead = async (threadId) => {
    if (!threadId) return;
    try {
      await fetch(`${API_BASE}/api/v1/chat/threads/${threadId}/read`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reader: 'admin' })
      });
    } catch (e) {
      console.error('Mark thread as read error:', e);
    }
  };

  const fetchThreadMessages = async (threadId) => {
    if (!threadId) return;
    try {
      const res = await fetch(`${API_BASE}/api/v1/chat/threads/${threadId}/messages`);
      const data = await res.json();
      if (data.success && data.data && setThreadMessages) {
        setThreadMessages(data.data);
      }
    } catch (e) {
      console.error('Fetch thread messages error:', e);
      showToastMsg?.('Failed to load thread messages', 'error');
    }
  };

  const fetchChatThreads = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/chat/threads`);
      const data = await res.json();
      if (data.success && data.data) {
        setChatThreads?.(data.data);
        if (!activeThreadId && data.data.length > 0) {
          const firstId = data.data[0].id;
          setActiveThreadId?.(firstId);
          fetchThreadMessages(firstId);
          markThreadAsRead(firstId);
        }
      }
    } catch (e) {
      console.error('Fetch chat threads error:', e);
      showToastMsg?.('Failed to sync chat threads', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSelectThread = (thread) => {
    setActiveThreadId?.(thread.id);
    if (socketRef?.current?.connected) {
      socketRef.current.emit('join_thread', thread.id);
    }
    fetchThreadMessages(thread.id);
    setChatThreads?.((prev) =>
      prev.map((item) => (item.id === thread.id ? { ...item, unreadCountAdmin: 0 } : item))
    );
    markThreadAsRead(thread.id);
  };

  const handleSendAdminReply = async (customText) => {
    const textToSend = (customText || adminReplyText).trim();
    if (!textToSend || !activeThreadId) return;

    setIsSendingReply(true);
    const currentThread = chatThreads.find((t) => t.id === activeThreadId);
    const optimisticMsg = {
      id: `msg_${Date.now()}`,
      threadId: activeThreadId,
      sender: 'admin',
      senderName: 'Er. Vikram Sharma (Admin Desk)',
      text: textToSend,
      createdAt: new Date().toISOString()
    };

    try {
      const res = await fetch(`${API_BASE}/api/v1/chat/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId: activeThreadId,
          sender: 'admin',
          senderName: 'Er. Vikram Sharma (Admin Desk)',
          text: textToSend,
          contextType: currentThread?.contextType,
          contextTag: currentThread?.contextTag,
          quoteNumber: currentThread?.quoteNumber,
          requestNumber: currentThread?.requestNumber,
          bookingNumber: currentThread?.bookingNumber,
          customerName: currentThread?.customerName,
          customerPhone: currentThread?.customerPhone,
          vendorId: currentThread?.vendorId
        })
      });
      const data = await res.json();
      if (data && data.success && data.data) {
        setThreadMessages?.((prev) =>
          prev.some((m) => m.id === data.data.id) ? prev : [...prev, data.data]
        );
        if (!customText) setAdminReplyText?.('');
        fetchChatThreads();
      } else {
        setThreadMessages?.((prev) => [...prev, optimisticMsg]);
        if (!customText) setAdminReplyText?.('');
      }
    } catch (e) {
      setThreadMessages?.((prev) => [...prev, optimisticMsg]);
      if (!customText) setAdminReplyText?.('');
      showToastMsg?.('Message queued locally (offline sync)', 'warning');
    } finally {
      setIsSendingReply(false);
    }
  };

  const callCustomer = (phone) => {
    if (!phone) return;
    window.open(`tel:${phone}`, '_self');
  };

  const filteredThreads = chatThreads.filter((t) => {
    if (chatFilterType !== 'ALL' && t.contextType !== chatFilterType) return false;
    if (!chatSearch.trim()) return true;
    const q = chatSearch.toLowerCase();
    return (
      t.customerName?.toLowerCase().includes(q) ||
      t.customerPhone?.toLowerCase().includes(q) ||
      t.quoteNumber?.toLowerCase().includes(q) ||
      t.requestNumber?.toLowerCase().includes(q) ||
      t.bookingNumber?.toLowerCase().includes(q) ||
      t.contextTag?.toLowerCase().includes(q) ||
      t.lastMessage?.toLowerCase().includes(q)
    );
  });

  const currentThread =
    chatThreads.find((t) => t.id === activeThreadId) ||
    (activeThreadId ? { id: activeThreadId, customerName: 'Client' } : null);

  return (
    <div
      className="bg-white rounded-lg border border-slate-200 overflow-hidden grid grid-cols-12 min-h-0"
      style={{ height: 'calc(100vh - 112px)', minHeight: '520px' }}
    >
      {/* Left Column: Conversation Threads */}
      <div
        className={`col-span-12 md:col-span-5 lg:col-span-4 border-r border-slate-200 flex flex-col min-h-0 bg-slate-50 ${
          activeThreadId ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-3 border-b border-slate-200 space-y-2.5 bg-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  socketConnected ? 'bg-emerald-500' : 'bg-red-500'
                }`}
              />
              <span className="text-sm font-semibold text-slate-900">
                Customer Chats ({chatThreads.length})
              </span>
              {currentUserRole && (
                <span className="text-xs text-slate-500">· {currentUserRole}</span>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                fetchChatThreads();
                if (activeThreadId) fetchThreadMessages(activeThreadId);
              }}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded border border-slate-200"
              title="Sync Threads"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                placeholder="Search client, quote #, phone..."
                className="w-full pl-8 pr-3 py-1.5 text-sm text-slate-900 placeholder-slate-400 bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-500"
              />
            </div>
            <select
              value={chatFilterType}
              onChange={(e) => setChatFilterType(e.target.value)}
              className="px-2.5 py-1.5 text-sm text-slate-700 bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-500"
            >
              {THREAD_FILTER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
          {filteredThreads.length === 0 ? (
            <div className="p-8 text-center text-slate-500 space-y-1.5">
              <MessageCircle className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-700">No conversations found</p>
              <p className="text-xs text-slate-500">
                Customer inquiries from app and quotes will appear here.
              </p>
            </div>
          ) : (
            filteredThreads.map((t) => {
              const isSelected = activeThreadId === t.id;
              const unread = t.unreadCountAdmin || 0;
              const badge = getContextBadge(t);

              return (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => handleSelectThread(t)}
                  className={`w-full text-left p-3 flex items-start justify-between gap-2 border-l-4 ${
                    isSelected
                      ? 'bg-blue-50 border-blue-600'
                      : 'bg-white hover:bg-slate-50 border-transparent'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {t.customerName || 'Customer'}
                      </span>
                      <span className="text-xs text-slate-500 shrink-0">
                        {formatMessageTime(t.lastMessageTime)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded text-xs border ${badge.className}`}>
                        {badge.label}
                      </span>
                      {unread > 0 && (
                        <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-red-600 text-white">
                          {unread} new
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 truncate">
                      {t.lastMessage || 'No messages yet'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Column: Active Thread View */}
      <div
        className={`col-span-12 md:col-span-7 lg:col-span-8 flex flex-col min-h-0 bg-white ${
          !activeThreadId ? 'hidden md:flex' : 'flex'
        }`}
      >
        {!currentThread ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50">
            <MessageCircle className="w-10 h-10 text-slate-400 mb-3" />
            <h3 className="text-base font-semibold text-slate-900">Select a Conversation</h3>
            <p className="text-sm text-slate-600 max-w-sm mt-1">
              Choose any customer thread from the left panel to review questions and reply in real time.
            </p>
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-white shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveThreadId?.(null)}
                  className="md:hidden p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded"
                  title="Back to conversations"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900 truncate">
                      {currentThread.customerName || 'Customer'}
                    </h3>
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Active
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 truncate">
                    {currentThread.customerPhone || 'Customer App Client'}
                    {currentThread.contextTag ? ` · ${currentThread.contextTag}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {currentThread.bookingNumber && (
                  <button
                    type="button"
                    onClick={() => {
                      const found = directBookings.find(
                        (b) => b.bookingNumber === currentThread.bookingNumber
                      );
                      if (found && setSelectedBookingForDrawer) {
                        setSelectedBookingForDrawer(found);
                      }
                      navigateTo('direct-bookings');
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Booking</span>
                  </button>
                )}
                {currentThread.quoteNumber && (
                  <button
                    type="button"
                    onClick={() => navigateTo('quotations')}
                    className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Quote</span>
                  </button>
                )}
                {currentThread.requestNumber && (
                  <button
                    type="button"
                    onClick={() => navigateTo('requests')}
                    className="px-2.5 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Request</span>
                  </button>
                )}
                {currentThread.customerPhone && (
                  <button
                    type="button"
                    onClick={() => callCustomer(currentThread.customerPhone)}
                    className="p-1.5 rounded text-slate-700 hover:text-blue-600 hover:bg-slate-100 border border-slate-200"
                    title="Call Customer"
                  >
                    <PhoneCall className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Message Stream */}
            <div className="flex-1 overflow-y-auto min-h-0 p-4 space-y-3 bg-slate-50">
              {threadMessages.length === 0 ? (
                <div className="py-12 text-center text-slate-500 space-y-1">
                  <p className="text-sm font-medium text-slate-700">
                    No messages in this conversation yet
                  </p>
                  <p className="text-xs text-slate-500">
                    Send a message below to start the discussion.
                  </p>
                </div>
              ) : (
                threadMessages.map((msg) => {
                  const isAdmin = msg.sender === 'admin';
                  return (
                    <div
                      key={msg.id || msg.createdAt}
                      className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                    >
                      <span className="text-xs text-slate-500 mb-1 px-1">
                        {isAdmin
                          ? 'Er. Vikram Sharma (Admin Desk)'
                          : msg.senderName || currentThread.customerName || 'Customer'}{' '}
                        · {formatMessageTime(msg.createdAt)}
                      </span>
                      <div
                        className={`max-w-[85%] sm:max-w-[75%] px-3.5 py-2.5 rounded-lg text-sm ${
                          isAdmin
                            ? 'bg-blue-600 text-white'
                            : 'bg-white text-slate-900 border border-slate-200'
                        }`}
                      >
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                        {isAdmin && (
                          <div className="flex items-center justify-end gap-1 mt-1 text-xs text-blue-100">
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>Delivered</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatMessagesEndRef} />
            </div>

            {/* Quick Replies */}
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center gap-2 overflow-x-auto shrink-0">
              <span className="text-xs text-slate-500 shrink-0">Quick reply:</span>
              {QUICK_REPLIES.map((chip, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => handleSendAdminReply(chip)}
                  className="px-2.5 py-1 rounded bg-white border border-slate-200 text-xs text-slate-700 hover:text-blue-600 hover:border-blue-300 whitespace-nowrap"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Admin Reply Input */}
            <div className="p-3 bg-white border-t border-slate-200 shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendAdminReply();
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={adminReplyText}
                  onChange={(e) => setAdminReplyText?.(e.target.value)}
                  placeholder="Write a message to customer... (Press Enter to send)"
                  className="flex-1 px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded focus:outline-none focus:border-blue-500 placeholder-slate-400"
                />
                <button
                  type="submit"
                  disabled={isSendingReply || !adminReplyText.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded shrink-0"
                >
                  {isSendingReply ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
