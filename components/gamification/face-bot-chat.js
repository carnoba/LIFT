"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Send, 
  Shield, 
  Zap, 
  User,
  Bot,
  Trash2,
  ArrowLeft,
  X as CloseIcon
} from "lucide-react";
import { useSessionStore, useCoachStore } from "@/lib/store";
import { db } from "@/lib/firebase";
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  onSnapshot, 
  serverTimestamp, 
  limit,
  deleteDoc,
  getDocs
} from "firebase/firestore";

export default function FaceBotChat({ currentScan = null, standalone = false }) {
  const { user } = useSessionStore();
  const { coachContext, clearCoachContext } = useCoachStore();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const scrollRef = useRef(null);
  const bottomRef = useRef(null);

  // Smooth auto-scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // LOAD CHAT HISTORY
  useEffect(() => {
    if (!user) return;

    const chatRef = collection(db, `users/${user.uid}/chats`);
    const q = query(chatRef, orderBy("timestamp", "asc"), limit(50));
    
    const unsub = onSnapshot(q, (snap) => {
      if (snap.empty) {
        initGreeting();
      } else {
        const history = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setMessages(history);
      }
    });

    return () => unsub();
  }, [user]);

  const initGreeting = () => {
    const name = user?.displayName?.split(' ')[0] || "Syed";
    
    let greeting = "";
    let actions = [];

    if (coachContext?.reason === 'habit_support') {
      greeting = `${name}, I saw the setback in your "${coachContext.data.habit}" quest. Don't sweat it — consistency beats perfection. Ready to get back on track?`;
      actions = [{ label: "Restart Quest", link: "/habits" }];
    } else if (currentScan) {
      const match = currentScan.aesthetic_match || "Rising Star";
      const sym = currentScan.metrics?.symmetry_balance || "Developing";
      
      greeting = `What's up, ${name}! Your ${match} scan is locked in. Symmetry reads ${sym}. What do you want to work on today?`;
      actions = [{ label: "Show Protocols", link: "/challenges" }];
    } else {
      greeting = `What's up, ${name}! Ready to lock in? Your last scan showed solid progress. What's our focus today?`;
      actions = [{ label: "Start Daily Quest", link: "/challenges" }];
    }

    setMessages([{ 
      role: 'bot', 
      text: greeting, 
      actions,
      timestamp: Date.now() 
    }]);
  };

  const handleAction = (action) => {
    if (action.link === 'reset') {
       window.location.reload(); 
    } else if (action.link.startsWith('/')) {
       window.location.href = action.link;
    }
  };

  const handleSend = async (overrideInput = null) => {
    const text = overrideInput || input;
    if (!text.trim() || loading || !user) return;

    const userMsg = { 
      role: 'user', 
      text, 
      timestamp: serverTimestamp() 
    };

    setInput("");
    setLoading(true);

    try {
      const chatRef = collection(db, `users/${user.uid}/chats`);
      await addDoc(chatRef, userMsg);

      const contextData = {
        currentScan: currentScan || null,
        recentContext: coachContext || null,
        history: messages.slice(-5).map(m => ({ role: m.role, text: m.text }))
      };

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMsg],
          context: contextData,
          persona: coachContext?.reason || (currentScan ? 'aesthetic_expert' : 'general'),
          userName: user?.displayName || "Syed"
        })
      });

      if (res.ok) {
        const data = await res.json();
        await addDoc(chatRef, {
          role: 'bot',
          text: data.text,
          timestamp: serverTimestamp()
        });
      } else {
        throw new Error("API Failed");
      }
    } catch (err) {
      console.error("Chat error:", err);
      setMessages(prev => [...prev, { role: 'bot', text: "Connection dropped. Please try again." }]);
    } finally {
      setLoading(false);
    }
  };

  // ACTUAL DELETE (called from our custom modal)
  const confirmDeleteHistory = async () => {
    try {
      const chatRef = collection(db, `users/${user.uid}/chats`);
      const snap = await getDocs(chatRef);
      const deleteOps = snap.docs.map(d => deleteDoc(d.ref));
      await Promise.all(deleteOps);
      setMessages([]);
    } catch (e) {
      console.error("Delete failed:", e);
    }
    setShowDeleteModal(false);
  };

  return (
    <div className={`bg-white border border-slate-100 rounded-[32px] md:rounded-[48px] p-4 md:p-10 shadow-2xl shadow-indigo-50 relative overflow-hidden flex flex-col ${standalone ? 'h-[75vh] md:h-[700px]' : 'w-full max-w-2xl mx-auto h-[65vh] min-h-[450px] md:h-auto md:min-h-[500px]'}`}>
      <div className="absolute top-0 right-0 w-48 h-48 md:w-64 md:h-64 bg-indigo-50 rounded-full blur-[60px] md:blur-[80px] -mr-24 -mt-24 md:-mr-32 md:-mt-32 opacity-30" />
      
      {/* Header with Back button */}
      <div className="flex flex-row items-center justify-between gap-2 md:gap-4 mb-4 md:mb-8 relative z-10 shrink-0">
        <div className="flex flex-1 items-center gap-3 md:gap-4 truncate">
          <button 
            onClick={() => window.history.back()} 
            className="w-10 h-10 md:w-10 md:h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-900 transition-all active:scale-95 touch-manipulation shrink-0"
            title="Go Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-10 h-10 md:w-12 md:h-12 bg-slate-900 rounded-[14px] md:rounded-2xl flex items-center justify-center text-[#ccff00] shadow-xl shadow-slate-200 shrink-0">
            <Bot className="w-5 h-5 md:w-6 md:h-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg md:text-xl font-black italic uppercase tracking-tighter text-slate-900 leading-none truncate">Expert Coach</h3>
            <div className="flex items-center gap-1.5 mt-1 md:mt-1.5">
               <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shrink-0" />
               <span className="text-[9px] md:text-[10px] font-black uppercase tracking-widest text-slate-400 truncate">Online</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-3 shrink-0">
           {coachContext && (
             <button 
               onClick={clearCoachContext}
               className="px-2 py-1.5 md:px-3 md:py-1.5 bg-indigo-50 border border-indigo-100 rounded-lg text-[8px] md:text-[9px] font-black text-indigo-600 uppercase tracking-widest touch-manipulation"
             >
               Reset Link
             </button>
           )}
           <button 
             onClick={() => setShowDeleteModal(true)}
             className="w-10 h-10 md:w-10 md:h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-400 hover:text-red-500 transition-all touch-manipulation"
             title="Clear History"
           >
              <Trash2 className="w-4 h-4 md:w-4 md:h-4" />
           </button>
        </div>
      </div>

      {/* ====== IN-APP DELETE CONFIRMATION MODAL ====== */}
      <AnimatePresence>
        {showDeleteModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm rounded-[32px] md:rounded-[48px]"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 10 }}
              className="bg-white rounded-3xl p-6 md:p-8 shadow-2xl border border-slate-100 max-w-sm w-full mx-6 text-center"
            >
              <div className="w-12 h-12 md:w-14 md:h-14 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4 md:mb-5">
                <Trash2 className="w-5 h-5 md:w-6 md:h-6 text-red-500" />
              </div>
              <h4 className="text-base md:text-lg font-black text-slate-900 italic uppercase tracking-tight mb-2">Clear Chat History?</h4>
              <p className="text-xs md:text-sm text-slate-400 font-medium mb-6 md:mb-8">All coach messages will be permanently deleted. This cannot be undone.</p>
              <div className="flex items-center gap-2 md:gap-3">
                <button 
                  onClick={() => setShowDeleteModal(false)} 
                  className="flex-1 py-3 md:py-3.5 bg-slate-50 border border-slate-200 rounded-xl text-[10px] md:text-[11px] font-black uppercase tracking-widest text-slate-500 hover:bg-slate-100 transition-all active:scale-95 touch-manipulation"
                >
                  Cancel
                </button>
                <button 
                  onClick={confirmDeleteHistory} 
                  className="flex-1 py-3 md:py-3.5 bg-red-500 rounded-xl text-[10px] md:text-[11px] font-black uppercase tracking-widest text-white hover:bg-red-600 transition-all active:scale-95 shadow-lg shadow-red-100 touch-manipulation"
                >
                  Delete All
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Chat Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-4 md:space-y-5 pr-1 md:pr-2 mb-4 md:mb-6 custom-scrollbar"
      >
          {messages.map((m, i) => (
            <motion.div
              key={m.id || i}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className={`flex items-start gap-2.5 md:gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div className={`w-7 h-7 md:w-8 md:h-8 rounded-xl md:rounded-xl shrink-0 flex items-center justify-center shadow-sm ${
                m.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-900 text-[#ccff00]'
              }`}>
                {m.role === 'user' ? <User className="w-3.5 h-3.5 md:w-4 md:h-4" /> : <Bot className="w-3.5 h-3.5 md:w-4 md:h-4" />}
              </div>
              
              <div className="flex flex-col gap-1.5 md:gap-2 max-w-[88%] md:max-w-[85%]">
                <div className={`p-4 md:p-5 rounded-[20px] md:rounded-2xl text-[13px] md:text-[14px] font-medium leading-[1.6] md:leading-[1.7] h-auto min-h-fit whitespace-pre-wrap ${
                  m.role === 'user' 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 rounded-tr-md' 
                    : 'bg-slate-50 border border-slate-100 text-slate-700 rounded-tl-md'
                }`}>
                  {m.text}
                </div>
                
                {m.role === 'bot' && m.actions && m.actions.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-1">
                    {m.actions.map((act, ai) => (
                      <button
                        key={ai}
                        onClick={() => handleAction(act)}
                        className="px-3 md:px-4 py-2 bg-white border border-slate-200 rounded-xl text-[9px] md:text-[10px] font-black uppercase tracking-widest text-slate-500 hover:bg-[#ccff00] hover:text-black hover:border-[#ccff00] transition-all italic active:scale-95 touch-manipulation"
                      >
                        {act.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 p-3 md:p-4">
               <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
               <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
               <div className="w-1.5 h-1.5 md:w-2 md:h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          )}

          <div ref={bottomRef} className="h-1" />
      </div>

      {/* Input Area - safe-area padded and touch optimized */}
      <div className="relative shrink-0 w-full mt-auto pb-safe">
        <input
          disabled={loading}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask your coach anything..."
          className="w-full bg-slate-50 border border-slate-100 rounded-xl md:rounded-2xl py-4 md:py-5 pl-5 pr-14 md:pl-6 md:pr-16 text-[13px] font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-200 transition-all touch-manipulation"
        />
        <button 
          disabled={loading}
          onClick={() => handleSend()}
          className="absolute right-2 top-2 md:right-2.5 md:top-2.5 w-10 md:w-10 h-10 md:h-10 bg-slate-900 rounded-[10px] md:rounded-xl flex items-center justify-center text-[#ccff00] hover:scale-105 active:scale-95 transition-all shadow-lg touch-manipulation"
        >
          <Send className="w-4 h-4 md:w-4 md:h-4 ml-0.5" />
        </button>
      </div>

      <div className="mt-3 md:mt-4 flex items-center justify-center gap-4 md:gap-6 opacity-30 pb-1">
        <div className="flex items-center gap-1.5">
          <Shield className="w-3 h-3 text-slate-400" />
          <span className="text-[7px] md:text-[8px] font-black uppercase tracking-[0.2em] md:tracking-widest text-slate-400">Encrypted</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Zap className="w-3 h-3 text-slate-400" />
          <span className="text-[7px] md:text-[8px] font-black uppercase tracking-[0.2em] md:tracking-widest text-slate-400">Neural Sync</span>
        </div>
      </div>
    </div>
  );
}
